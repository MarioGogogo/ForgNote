import { signToken, timingSafeEqualString, verifyToken } from "../lib/crypto.ts";
import {
	baseSecurityHeaders,
	getClientIp,
	htmlResponse,
	jsonResponse,
	parseCookies,
	PayloadTooLargeError,
	readBoundedJson,
	readBoundedText,
	serializeCookie,
} from "../lib/http.ts";
import {
	deleteNote,
	getNote,
	listNotesForAdmin,
	normalizeAdminPath,
	purgeAllNotes,
	purgeExpiredNotes,
} from "../lib/notes.ts";
import { consumeRateLimit } from "../lib/rateLimit.ts";
import {
	type SiteSettings,
	toPublicSettings,
	type UpdateSettingsInput,
	updateSettings,
} from "../lib/settings.ts";
import { renderAdminDashboardPage, renderAdminLoginPage } from "../ui/adminPage.ts";

const ADMIN_COOKIE_NAME = "fn_admin";
const ADMIN_SESSION_TTL = 12 * 3600; // 12 hours

function getAdminSigningSecret(adminPath: string, adminPassword: string): string {
	return `${adminPath}:${adminPassword}`;
}

async function isAdminAuthenticated(
	request: Request,
	adminPath: string,
	adminPassword: string,
): Promise<boolean> {
	const cookies = parseCookies(request);
	const token = cookies[ADMIN_COOKIE_NAME];
	if (!token) {
		return false;
	}
	const verified = await verifyToken<{ role: string }>(
		token,
		getAdminSigningSecret(adminPath, adminPassword),
		"admin-session",
	);
	return verified?.role === "admin";
}

export async function handleAdminRequest(
	request: Request,
	url: URL,
	env: Env,
	settings: SiteSettings,
): Promise<Response | null> {
	const adminPath = normalizeAdminPath(env.ADMIN_PATH);
	const adminPassword = (env.ADMIN_PASSWORD ?? "").trim();

	// If either ADMIN_PATH or ADMIN_PASSWORD is not configured, admin console is completely disabled
	if (!adminPath || !adminPassword) {
		return null;
	}

	const pathname = url.pathname.replace(/\/+$/g, "") || "/";
	if (pathname !== adminPath && !pathname.startsWith(`${adminPath}/`)) {
		return null;
	}

	const subPath = pathname.slice(adminPath.length) || "/";
	const isHttps = url.protocol === "https:";

	// Login endpoint
	if (subPath === "/login" && request.method === "POST") {
		const ip = getClientIp(request);
		const rl = await consumeRateLimit(env.DB, `admin_login:${ip}`, 10, 600);
		if (!rl.allowed) {
			return htmlResponse(
				renderAdminLoginPage(adminPath, settings.siteTitle, "尝试次数过多，请稍后再试。"),
				429,
				{ "Retry-After": String(rl.retryAfterSeconds) },
			);
		}

		let submitted = "";
		try {
			const ct = (request.headers.get("Content-Type") ?? "").toLowerCase();
			if (ct.includes("application/json")) {
				const body = await readBoundedJson<{ password?: string }>(request, 4096);
				submitted = typeof body?.password === "string" ? body.password : "";
			} else {
				const raw = await readBoundedText(request, 4096);
				const params = new URLSearchParams(raw);
				submitted = params.get("password") ?? "";
			}
		} catch (err) {
			if (err instanceof PayloadTooLargeError) {
				return jsonResponse({ error: "请求体过大" }, 413);
			}
			throw err;
		}

		const ok = await timingSafeEqualString(submitted, adminPassword);
		if (!ok) {
			return htmlResponse(renderAdminLoginPage(adminPath, settings.siteTitle, "密码错误。"), 401);
		}

		const token = await signToken(
			{ role: "admin" },
			getAdminSigningSecret(adminPath, adminPassword),
			"admin-session",
			ADMIN_SESSION_TTL,
		);
		const headers = baseSecurityHeaders({
			Location: adminPath,
			"Set-Cookie": serializeCookie(ADMIN_COOKIE_NAME, token, {
				path: adminPath,
				maxAge: ADMIN_SESSION_TTL,
				httpOnly: true,
				secure: isHttps,
				sameSite: "Strict",
			}),
		});
		return new Response(null, { status: 303, headers });
	}

	// Logout endpoint
	if (subPath === "/logout" && request.method === "POST") {
		const headers = baseSecurityHeaders({
			"Content-Type": "application/json; charset=utf-8",
			"Set-Cookie": serializeCookie(ADMIN_COOKIE_NAME, "", {
				path: adminPath,
				maxAge: 0,
				httpOnly: true,
				secure: isHttps,
				sameSite: "Strict",
			}),
		});
		return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
	}

	const authed = await isAdminAuthenticated(request, adminPath, adminPassword);

	// Admin UI entry
	if (subPath === "/" && request.method === "GET") {
		if (!authed) {
			return htmlResponse(renderAdminLoginPage(adminPath, settings.siteTitle), 200);
		}
		return htmlResponse(renderAdminDashboardPage(adminPath, settings.siteTitle), 200);
	}

	// Protected Admin API routes
	if (!authed) {
		return jsonResponse({ error: "未登录或会话已过期" }, 401);
	}

	if (subPath === "/api/overview" && request.method === "GET") {
		const search = url.searchParams.get("q") ?? "";
		const limit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
		const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
		const { notes, stats } = await listNotesForAdmin(env.DB, {
			search,
			limit: Number.isFinite(limit) ? limit : 50,
			offset: Number.isFinite(offset) ? offset : 0,
		});
		return jsonResponse({
			stats,
			settings: toPublicSettings(settings),
			notes,
		});
	}

	if (subPath === "/api/settings" && request.method === "PUT") {
		try {
			const body = await readBoundedJson<UpdateSettingsInput>(request, 16_384);
			if (!body || typeof body !== "object") {
				return jsonResponse({ error: "无效的 JSON 请求体" }, 400);
			}
			const updated = await updateSettings(env.DB, body);
			return jsonResponse({ settings: toPublicSettings(updated) });
		} catch (err) {
			if (err instanceof PayloadTooLargeError) {
				return jsonResponse({ error: "请求体过大" }, 413);
			}
			return jsonResponse({ error: err instanceof Error ? err.message : "保存配置失败" }, 400);
		}
	}

	if (subPath === "/api/notes/purge-expired" && request.method === "POST") {
		const deleted = await purgeExpiredNotes(env.DB);
		return jsonResponse({ deleted });
	}

	if (subPath === "/api/notes/purge-all" && request.method === "POST") {
		const body = await readBoundedJson<{ confirm?: string }>(request, 4096);
		if (body?.confirm !== "DELETE_ALL") {
			return jsonResponse({ error: "缺少确认口令 DELETE_ALL" }, 400);
		}
		const deleted = await purgeAllNotes(env.DB);
		return jsonResponse({ deleted });
	}

	if (subPath.startsWith("/api/notes/")) {
		const rawSlug = subPath.slice("/api/notes/".length);
		let slug: string;
		try {
			slug = decodeURIComponent(rawSlug);
		} catch {
			return jsonResponse({ error: "无效路径" }, 400);
		}
		if (!slug || slug.includes("/")) {
			return jsonResponse({ error: "无效路径" }, 400);
		}

		if (request.method === "GET") {
			const note = await getNote(env.DB, slug);
			if (!note) {
				return jsonResponse({ error: "笔记不存在或已过期" }, 404);
			}
			return jsonResponse({
				slug: note.slug,
				content: note.content,
				contentBytes: note.content_bytes,
				version: note.version,
				hasPassword: Boolean(note.password_hash),
				isReadonly: note.is_readonly === 1,
				expiresAt: note.expires_at,
				updatedAt: note.updated_at,
			});
		}

		if (request.method === "DELETE") {
			const deleted = await deleteNote(env.DB, slug);
			return jsonResponse({ deleted, slug });
		}
	}

	return jsonResponse({ error: "Not Found" }, 404);
}
