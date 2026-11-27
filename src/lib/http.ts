export class PayloadTooLargeError extends Error {
	readonly maxBytes: number;
	constructor(maxBytes: number) {
		super(`Payload exceeds maximum allowed size of ${maxBytes} bytes`);
		this.name = "PayloadTooLargeError";
		this.maxBytes = maxBytes;
	}
}

export function baseSecurityHeaders(extra?: Record<string, string>): Headers {
	const headers = new Headers({
		"X-Content-Type-Options": "nosniff",
		"X-Frame-Options": "DENY",
		"Referrer-Policy": "no-referrer",
		"X-Robots-Tag": "noindex, nofollow, noarchive",
		"Cache-Control": "no-store",
	});
	if (extra) {
		for (const [key, value] of Object.entries(extra)) {
			headers.set(key, value);
		}
	}
	return headers;
}

export function jsonResponse(
	data: unknown,
	status = 200,
	extraHeaders?: Record<string, string>,
): Response {
	const headers = baseSecurityHeaders({
		"Content-Type": "application/json; charset=utf-8",
		...extraHeaders,
	});
	return new Response(JSON.stringify(data), { status, headers });
}

export function textResponse(
	body: string,
	status = 200,
	extraHeaders?: Record<string, string>,
): Response {
	const headers = baseSecurityHeaders({
		"Content-Type": "text/plain; charset=utf-8",
		...extraHeaders,
	});
	return new Response(body, { status, headers });
}

export function htmlResponse(
	html: string,
	status = 200,
	extraHeaders?: Record<string, string>,
): Response {
	const headers = baseSecurityHeaders({
		"Content-Type": "text/html; charset=utf-8",
		"Content-Security-Policy":
			"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'",
		...extraHeaders,
	});
	return new Response(html, { status, headers });
}

export function getClientIp(request: Request): string {
	const cfIp = request.headers.get("CF-Connecting-IP")?.trim();
	if (cfIp) {
		return cfIp;
	}
	const forwarded = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
	if (forwarded) {
		return forwarded;
	}
	return "127.0.0.1";
}

export function parseCookies(request: Request): Record<string, string> {
	const raw = request.headers.get("Cookie");
	if (!raw) {
		return {};
	}
	const out: Record<string, string> = {};
	for (const part of raw.split(";")) {
		const idx = part.indexOf("=");
		if (idx <= 0) {
			continue;
		}
		const name = part.slice(0, idx).trim();
		const value = part.slice(idx + 1).trim();
		if (name) {
			try {
				out[name] = decodeURIComponent(value);
			} catch {
				out[name] = value;
			}
		}
	}
	return out;
}

export function serializeCookie(
	name: string,
	value: string,
	options: {
		path: string;
		maxAge?: number;
		httpOnly?: boolean;
		secure?: boolean;
		sameSite?: "Strict" | "Lax" | "None";
	},
): string {
	const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path}`];
	if (typeof options.maxAge === "number") {
		parts.push(`Max-Age=${options.maxAge}`);
	}
	if (options.httpOnly !== false) {
		parts.push("HttpOnly");
	}
	if (options.secure) {
		parts.push("Secure");
	}
	parts.push(`SameSite=${options.sameSite ?? "Strict"}`);
	return parts.join("; ");
}

export function isCliRequest(request: Request, url: URL): boolean {
	if (url.searchParams.has("raw")) {
		return true;
	}
	const accept = (request.headers.get("Accept") ?? "").toLowerCase();
	if (accept.includes("text/plain") && !accept.includes("text/html")) {
		return true;
	}
	const ua = (request.headers.get("User-Agent") ?? "").toLowerCase();
	if (
		ua.startsWith("curl/") ||
		ua.startsWith("wget/") ||
		ua.startsWith("httpie/") ||
		ua.includes("powershell") ||
		ua.startsWith("python-requests/") ||
		ua.startsWith("go-http-client/") ||
		ua.startsWith("libwww-perl/") ||
		ua.startsWith("fetch/")
	) {
		return true;
	}
	return false;
}

export async function readBoundedText(request: Request, maxBytes: number): Promise<string> {
	const contentLengthHeader = request.headers.get("Content-Length");
	if (contentLengthHeader) {
		const declared = Number.parseInt(contentLengthHeader, 10);
		if (Number.isFinite(declared) && declared > maxBytes) {
			throw new PayloadTooLargeError(maxBytes);
		}
	}
	if (!request.body) {
		return "";
	}
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) {
				break;
			}
			if (value) {
				total += value.byteLength;
				if (total > maxBytes) {
					await reader.cancel();
					throw new PayloadTooLargeError(maxBytes);
				}
				chunks.push(value);
			}
		}
	} finally {
		reader.releaseLock();
	}

	const merged = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		merged.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(merged);
}

export async function readBoundedJson<T>(request: Request, maxBytes: number): Promise<T | null> {
	const text = await readBoundedText(request, maxBytes);
	if (!text.trim()) {
		return null;
	}
	try {
		return JSON.parse(text) as T;
	} catch {
		return null;
	}
}
