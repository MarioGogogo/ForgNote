import { getLogo64Bytes, getLogo180Bytes } from "./assets/logoData.ts";
import { ensureSchema } from "./db/schema.ts";
import { handleAdminRequest } from "./handlers/admin.ts";
import { handleNoteRequest } from "./handlers/notes.ts";
import { baseSecurityHeaders, textResponse } from "./lib/http.ts";
import { purgeExpiredNotes } from "./lib/notes.ts";
import { purgeStaleRateLimits } from "./lib/rateLimit.ts";
import { getSettings } from "./lib/settings.ts";

function isMissingTableError(err: unknown): boolean {
	const msg = err instanceof Error ? err.message : String(err);
	return msg.toLowerCase().includes("no such table");
}

function pngAssetResponse(bytes: Uint8Array): Response {
	return new Response(bytes, {
		status: 200,
		headers: baseSecurityHeaders({
			"Content-Type": "image/png",
			"Cache-Control": "public, max-age=604800",
		}),
	});
}

async function routeRequest(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);

	if (url.pathname === "/robots.txt") {
		return textResponse("User-agent: *\nDisallow: /\n", 200);
	}
	if (url.pathname === "/logo.png" || url.pathname === "/apple-touch-icon.png") {
		return pngAssetResponse(getLogo180Bytes());
	}
	if (
		url.pathname === "/favicon.png" ||
		url.pathname === "/favicon.ico" ||
		url.pathname === "/favicon.svg"
	) {
		return pngAssetResponse(getLogo64Bytes());
	}

	const settings = await getSettings(env.DB);

	// Hidden admin routes are checked first; returns null when disabled or path doesn't match
	const adminRes = await handleAdminRequest(request, url, env, settings);
	if (adminRes) {
		return adminRes;
	}

	return handleNoteRequest(request, url, env, settings);
}

export default {
	async fetch(request, env) {
		try {
			return await routeRequest(request, env);
		} catch (err) {
			if (isMissingTableError(err)) {
				await ensureSchema(env.DB);
				return routeRequest(request, env);
			}
			console.error(
				JSON.stringify({
					event: "unhandled_fetch_error",
					message: err instanceof Error ? err.message : String(err),
				}),
			);
			return textResponse("Internal Server Error\n", 500);
		}
	},

	async scheduled(_controller, env) {
		try {
			const [notesDeleted, rateLimitsDeleted] = await Promise.all([
				purgeExpiredNotes(env.DB),
				purgeStaleRateLimits(env.DB),
			]);
			console.log(
				JSON.stringify({
					event: "scheduled_cleanup",
					notesDeleted,
					rateLimitsDeleted,
				}),
			);
		} catch (err) {
			if (isMissingTableError(err)) {
				await ensureSchema(env.DB);
				return;
			}
			console.error(
				JSON.stringify({
					event: "scheduled_cleanup_error",
					message: err instanceof Error ? err.message : String(err),
				}),
			);
		}
	},
} satisfies ExportedHandler<Env>;
