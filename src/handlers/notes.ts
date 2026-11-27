import { signToken, verifyPassword, verifyToken } from "../lib/crypto.ts";
import {
	baseSecurityHeaders,
	getClientIp,
	htmlResponse,
	isCliRequest,
	jsonResponse,
	parseCookies,
	PayloadTooLargeError,
	readBoundedJson,
	readBoundedText,
	serializeCookie,
	textResponse,
} from "../lib/http.ts";
import {
	deleteNote,
	generateAvailableSlug,
	getNote,
	normalizeAdminPath,
	type NoteRow,
	saveNote,
	validateSlug,
} from "../lib/notes.ts";
import { consumeRateLimit } from "../lib/rateLimit.ts";
import type { SiteSettings } from "../lib/settings.ts";
import { renderNotePage } from "../ui/notePage.ts";

const SITE_AUTH_COOKIE = "fn_site";
const NOTE_COOKIE_PREFIX = "fn_n_";
const AUTH_COOKIE_TTL = 24 * 3600;

function getCookieSigningSecret(env: Env): string {
	// Derive from configured admin secret or fallback constant scoped to this deployment
	return env.ADMIN_PASSWORD || env.ADMIN_PATH || "forgnote-local-default-key";
}

function noteCookieName(slug: string): string {
	return `${NOTE_COOKIE_PREFIX}${slug}`;
}

function hashPrefix(passwordHash: string): string {
	return passwordHash.slice(-24);
}

async function hasNoteAccess(
	request: Request,
	url: URL,
	env: Env,
	note: NoteRow | null,
): Promise<boolean> {
	if (!note || !note.password_hash) {
		return true;
	}
	const providedKey = request.headers.get("X-Note-Key") ?? url.searchParams.get("key");
	if (providedKey) {
		return verifyPassword(providedKey, note.password_hash);
	}
	const cookies = parseCookies(request);
	const token = cookies[noteCookieName(note.slug)];
	if (!token) {
		return false;
	}
	const payload = await verifyToken<{ slug: string; hp: string }>(
		token,
		getCookieSigningSecret(env),
		"note-access",
	);
	return payload?.slug === note.slug && payload?.hp === hashPrefix(note.password_hash);
}

async function hasSiteWriteAccess(
	request: Request,
	url: URL,
	env: Env,
	settings: SiteSettings,
): Promise<{ allowed: boolean; reason?: "readonly" | "passcode" }> {
	if (settings.accessMode === "readonly") {
		return { allowed: false, reason: "readonly" };
	}
	if (settings.accessMode !== "passcode" || !settings.sitePasscodeHash) {
		return { allowed: true };
	}
	const provided = request.headers.get("X-Site-Passcode") ?? url.searchParams.get("passcode");
	if (provided) {
		const ok = await verifyPassword(provided, settings.sitePasscodeHash);
		return ok ? { allowed: true } : { allowed: false, reason: "passcode" };
	}
	const cookies = parseCookies(request);
	const token = cookies[SITE_AUTH_COOKIE];
	if (!token) {
		return { allowed: false, reason: "passcode" };
	}
	const payload = await verifyToken<{ scope: string; hp: string }>(
		token,
		getCookieSigningSecret(env),
		"site-write",
	);
	if (payload?.scope === "write" && payload?.hp === hashPrefix(settings.sitePasscodeHash)) {
		return { allowed: true };
	}
	return { allowed: false, reason: "passcode" };
}

function formatNoteJson(note: NoteRow | null, slug: string, settings: SiteSettings) {
	return {
		slug,
		exists: Boolean(note),
		content: note?.content ?? "",
		contentBytes: note?.content_bytes ?? 0,
		version: note?.version ?? 0,
		hasPassword: Boolean(note?.password_hash),
		isReadonly: note?.is_readonly === 1,
		expiresAt: note?.expires_at ?? null,
		updatedAt: note?.updated_at ?? null,
		accessMode: settings.accessMode,
		maxNoteBytes: settings.maxNoteBytes,
		defaultTtlSeconds: settings.defaultTtlSeconds,
	};
}

export async function handleNoteRequest(
	request: Request,
	url: URL,
	env: Env,
	settings: SiteSettings,
): Promise<Response> {
	const adminPath = normalizeAdminPath(env.ADMIN_PATH);
	const isHttps = url.protocol === "https:";
	const pathname = url.pathname;

	// Root: generate short typo-resistant slug and redirect
	if (pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
		const slug = await generateAvailableSlug(
			env.DB,
			settings.slugLength,
			settings.reservedSlugs,
			adminPath,
		);
		const headers = baseSecurityHeaders({
			Location: `/${slug}`,
		});
		return new Response(null, { status: 302, headers });
	}

	// Site-wide passcode unlock endpoint
	if (pathname === "/_api/site-auth" && request.method === "POST") {
		if (settings.accessMode !== "passcode" || !settings.sitePasscodeHash) {
			return jsonResponse({ ok: true });
		}
		const ip = getClientIp(request);
		const rl = await consumeRateLimit(env.DB, `site_auth:${ip}`, 15, 600);
		if (!rl.allowed) {
			return jsonResponse({ error: "尝试次数过多，请稍后再试" }, 429, {
				"Retry-After": String(rl.retryAfterSeconds),
			});
		}
		const body = await readBoundedJson<{ passcode?: string }>(request, 4096);
		const passcode = typeof body?.passcode === "string" ? body.passcode : "";
		const ok = await verifyPassword(passcode, settings.sitePasscodeHash);
		if (!ok) {
			return jsonResponse({ error: "口令错误" }, 401);
		}
		const token = await signToken(
			{ scope: "write", hp: hashPrefix(settings.sitePasscodeHash) },
			getCookieSigningSecret(env),
			"site-write",
			AUTH_COOKIE_TTL,
		);
		return jsonResponse({ ok: true }, 200, {
			"Set-Cookie": serializeCookie(SITE_AUTH_COOKIE, token, {
				path: "/",
				maxAge: AUTH_COOKIE_TTL,
				httpOnly: true,
				secure: isHttps,
				sameSite: "Lax",
			}),
		});
	}

	// Internal JSON API: /_api/notes/:slug[/unlock]
	if (pathname.startsWith("/_api/notes/")) {
		const rest = pathname.slice("/_api/notes/".length);
		const isUnlock = rest.endsWith("/unlock");
		const rawSlug = isUnlock ? rest.slice(0, -"/unlock".length) : rest;
		let decodedSlug: string;
		try {
			decodedSlug = decodeURIComponent(rawSlug);
		} catch {
			return jsonResponse({ error: "无效笔记路径" }, 400);
		}
		const slug = validateSlug(decodedSlug, settings.reservedSlugs, adminPath);
		if (!slug) {
			return jsonResponse({ error: "不支持的路径名称（仅允许字母、数字、-_）" }, 400);
		}

		if (isUnlock && request.method === "POST") {
			const ip = getClientIp(request);
			const rl = await consumeRateLimit(env.DB, `note_auth:${ip}:${slug}`, 15, 600);
			if (!rl.allowed) {
				return jsonResponse({ error: "尝试次数过多，请稍后再试" }, 429, {
					"Retry-After": String(rl.retryAfterSeconds),
				});
			}
			const note = await getNote(env.DB, slug);
			if (!note || !note.password_hash) {
				return jsonResponse(formatNoteJson(note, slug, settings));
			}
			const body = await readBoundedJson<{ password?: string }>(request, 4096);
			const password = typeof body?.password === "string" ? body.password : "";
			const ok = await verifyPassword(password, note.password_hash);
			if (!ok) {
				return jsonResponse({ error: "密码错误" }, 401);
			}
			const token = await signToken(
				{ slug, hp: hashPrefix(note.password_hash) },
				getCookieSigningSecret(env),
				"note-access",
				AUTH_COOKIE_TTL,
			);
			return jsonResponse(formatNoteJson(note, slug, settings), 200, {
				"Set-Cookie": serializeCookie(noteCookieName(slug), token, {
					path: "/",
					maxAge: AUTH_COOKIE_TTL,
					httpOnly: true,
					secure: isHttps,
					sameSite: "Lax",
				}),
			});
		}

		if (isUnlock) {
			return jsonResponse({ error: "Method Not Allowed" }, 405);
		}

		if (request.method === "GET") {
			const note = await getNote(env.DB, slug);
			const allowed = await hasNoteAccess(request, url, env, note);
			if (!allowed) {
				return jsonResponse({ slug, locked: true, hasPassword: true }, 401);
			}
			return jsonResponse(formatNoteJson(note, slug, settings));
		}

		if (request.method === "PUT") {
			const writeCheck = await hasSiteWriteAccess(request, url, env, settings);
			if (!writeCheck.allowed) {
				return jsonResponse(
					{
						error:
							writeCheck.reason === "readonly" ? "站点当前处于全局只读模式" : "需要全局写入口令",
						code: writeCheck.reason === "readonly" ? "SITE_READONLY" : "SITE_PASSCODE_REQUIRED",
					},
					403,
				);
			}

			const existing = await getNote(env.DB, slug);
			const noteAllowed = await hasNoteAccess(request, url, env, existing);
			if (!noteAllowed) {
				return jsonResponse({ error: "此笔记受密码保护，请先解锁", locked: true }, 401);
			}

			const ip = getClientIp(request);
			const rl = await consumeRateLimit(env.DB, `write:${ip}`, settings.writeRateLimitPerMin, 60);
			if (!rl.allowed) {
				return jsonResponse({ error: "写入过于频繁，请稍后再试" }, 429, {
					"Retry-After": String(rl.retryAfterSeconds),
				});
			}

			interface PutPayload {
				content?: unknown;
				baseVersion?: unknown;
				force?: unknown;
				ttlSeconds?: unknown;
				isReadonly?: unknown;
				password?: unknown;
			}

			let body: PutPayload | null;
			try {
				body = await readBoundedJson<PutPayload>(request, settings.maxNoteBytes + 32_768);
			} catch (err) {
				if (err instanceof PayloadTooLargeError) {
					return jsonResponse({ error: `内容超过上限 ${settings.maxNoteBytes} 字节` }, 413);
				}
				throw err;
			}
			if (!body || typeof body.content !== "string") {
				return jsonResponse({ error: "缺少有效 content 字段" }, 400);
			}

			const passwordOption =
				body.password === null
					? null
					: typeof body.password === "string"
						? body.password
						: undefined;

			const result = await saveNote(env.DB, {
				slug,
				content: body.content,
				maxNoteBytes: settings.maxNoteBytes,
				defaultTtlSeconds: settings.defaultTtlSeconds,
				baseVersion: typeof body.baseVersion === "number" ? body.baseVersion : undefined,
				force: body.force === true,
				ttlSeconds: typeof body.ttlSeconds === "number" ? body.ttlSeconds : undefined,
				isReadonly: typeof body.isReadonly === "boolean" ? body.isReadonly : undefined,
				password: passwordOption,
			});

			if (result.status === "too_large") {
				return jsonResponse({ error: `内容超过上限 ${result.maxBytes} 字节` }, 413);
			}
			if (result.status === "readonly") {
				return jsonResponse({ error: "当前笔记已开启只读锁定" }, 403);
			}
			if (result.status === "conflict") {
				return jsonResponse(
					{
						conflict: true,
						error: "版本冲突",
						current: formatNoteJson(result.current, slug, settings),
					},
					409,
				);
			}
			if (result.status === "deleted") {
				return jsonResponse({ deleted: true, slug });
			}

			const extraHeaders: Record<string, string> = {};
			// If user just set/changed a password, auto-issue unlock cookie for their browser
			if (
				result.note.password_hash &&
				typeof passwordOption === "string" &&
				passwordOption.length > 0
			) {
				const token = await signToken(
					{ slug, hp: hashPrefix(result.note.password_hash) },
					getCookieSigningSecret(env),
					"note-access",
					AUTH_COOKIE_TTL,
				);
				extraHeaders["Set-Cookie"] = serializeCookie(noteCookieName(slug), token, {
					path: "/",
					maxAge: AUTH_COOKIE_TTL,
					httpOnly: true,
					secure: isHttps,
					sameSite: "Lax",
				});
			}

			return jsonResponse(formatNoteJson(result.note, slug, settings), 200, extraHeaders);
		}

		if (request.method === "DELETE") {
			const writeCheck = await hasSiteWriteAccess(request, url, env, settings);
			if (!writeCheck.allowed) {
				return jsonResponse(
					{
						error:
							writeCheck.reason === "readonly" ? "站点当前处于全局只读模式" : "需要全局写入口令",
						code: writeCheck.reason === "readonly" ? "SITE_READONLY" : "SITE_PASSCODE_REQUIRED",
					},
					403,
				);
			}
			const existing = await getNote(env.DB, slug);
			const noteAllowed = await hasNoteAccess(request, url, env, existing);
			if (!noteAllowed) {
				return jsonResponse({ error: "此笔记受密码保护，请先解锁" }, 401);
			}
			if (existing?.is_readonly === 1) {
				return jsonResponse({ error: "只读锁定笔记需先取消只读才能销毁" }, 403);
			}
			await deleteNote(env.DB, slug);
			return jsonResponse({ deleted: true, slug });
		}

		return jsonResponse({ error: "Method Not Allowed" }, 405);
	}

	// Public note routes: /:slug or /:slug/raw
	const trimmedPath = pathname.replace(/^\/+|\/+$/g, "");
	const segments = trimmedPath.split("/");
	if (segments.length > 2 || (segments.length === 2 && segments[1] !== "raw")) {
		return textResponse("Not Found\n", 404);
	}

	let decodedSlug: string;
	try {
		decodedSlug = decodeURIComponent(segments[0] ?? "");
	} catch {
		return textResponse("Invalid note path\n", 400);
	}

	const slug = validateSlug(decodedSlug, settings.reservedSlugs, adminPath);
	if (!slug) {
		return textResponse("Invalid or reserved path\n", 400);
	}

	const isRawRoute = segments.length === 2 && segments[1] === "raw";

	// GET/HEAD /:slug or /:slug/raw
	if (request.method === "GET" || request.method === "HEAD") {
		if (isRawRoute || isCliRequest(request, url)) {
			const note = await getNote(env.DB, slug);
			const allowed = await hasNoteAccess(request, url, env, note);
			if (!allowed) {
				return textResponse(
					request.method === "HEAD"
						? ""
						: "This note is password-protected. Pass header 'X-Note-Key: <password>' or '?key=<password>'.\n",
					401,
				);
			}
			return textResponse(request.method === "HEAD" ? "" : (note?.content ?? ""), 200);
		}
		const html =
			request.method === "HEAD"
				? ""
				: renderNotePage({
						siteTitle: settings.siteTitle,
						slug,
						origin: url.origin,
						defaultTtlSeconds: settings.defaultTtlSeconds,
						maxNoteBytes: settings.maxNoteBytes,
						accessMode: settings.accessMode,
					});
		return htmlResponse(html);
	}

	// Direct CLI write: POST /:slug or PUT /:slug
	if (!isRawRoute && (request.method === "POST" || request.method === "PUT")) {
		const writeCheck = await hasSiteWriteAccess(request, url, env, settings);
		if (!writeCheck.allowed) {
			return textResponse(
				writeCheck.reason === "readonly"
					? "Site is in readonly mode.\n"
					: "Site write passcode required. Pass header 'X-Site-Passcode: <passcode>'.\n",
				403,
			);
		}
		const existing = await getNote(env.DB, slug);
		const noteAllowed = await hasNoteAccess(request, url, env, existing);
		if (!noteAllowed) {
			return textResponse(
				"This note is password-protected. Pass header 'X-Note-Key: <password>'.\n",
				401,
			);
		}
		const ip = getClientIp(request);
		const rl = await consumeRateLimit(env.DB, `write:${ip}`, settings.writeRateLimitPerMin, 60);
		if (!rl.allowed) {
			return textResponse("Rate limit exceeded. Try again later.\n", 429, {
				"Retry-After": String(rl.retryAfterSeconds),
			});
		}

		let content: string;
		try {
			const ct = (request.headers.get("Content-Type") ?? "").toLowerCase();
			const rawBody = await readBoundedText(request, settings.maxNoteBytes);
			if (ct.includes("application/x-www-form-urlencoded")) {
				// Support `curl -d "text=hello"` AND `curl -d "hello"` seamlessly
				const params = new URLSearchParams(rawBody);
				if (params.has("text") && Array.from(params.keys()).length === 1) {
					content = params.get("text") ?? "";
				} else {
					content = rawBody;
				}
			} else {
				content = rawBody;
			}
		} catch (err) {
			if (err instanceof PayloadTooLargeError) {
				return textResponse(`Payload exceeds limit (${settings.maxNoteBytes} bytes).\n`, 413);
			}
			throw err;
		}

		const ttlHeader = request.headers.get("X-Note-TTL") ?? url.searchParams.get("ttl");
		const parsedTtl = ttlHeader !== null ? Number.parseInt(ttlHeader, 10) : Number.NaN;

		const result = await saveNote(env.DB, {
			slug,
			content,
			maxNoteBytes: settings.maxNoteBytes,
			defaultTtlSeconds: settings.defaultTtlSeconds,
			force: true,
			ttlSeconds: Number.isFinite(parsedTtl) ? parsedTtl : undefined,
		});

		if (result.status === "too_large") {
			return textResponse(`Payload exceeds limit (${result.maxBytes} bytes).\n`, 413);
		}
		if (result.status === "readonly") {
			return textResponse("Note is locked as readonly.\n", 403);
		}
		if (result.status === "conflict") {
			return textResponse("Write conflict, please retry.\n", 409);
		}
		if (result.status === "deleted") {
			return textResponse(`Deleted /${slug}\n`, 200);
		}
		return textResponse(`Saved /${slug} (${result.note.content_bytes} bytes)\n`, 200);
	}

	// Direct CLI delete: DELETE /:slug
	if (!isRawRoute && request.method === "DELETE") {
		const writeCheck = await hasSiteWriteAccess(request, url, env, settings);
		if (!writeCheck.allowed) {
			return textResponse(
				writeCheck.reason === "readonly"
					? "Site is in readonly mode.\n"
					: "Site write passcode required.\n",
				403,
			);
		}
		const existing = await getNote(env.DB, slug);
		const noteAllowed = await hasNoteAccess(request, url, env, existing);
		if (!noteAllowed) {
			return textResponse("Password required.\n", 401);
		}
		if (existing?.is_readonly === 1) {
			return textResponse("Note is locked as readonly.\n", 403);
		}
		await deleteNote(env.DB, slug);
		return textResponse(`Deleted /${slug}\n`, 200);
	}

	return textResponse("Method Not Allowed\n", 405);
}
