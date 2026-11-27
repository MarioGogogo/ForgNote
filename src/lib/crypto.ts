const SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"; // 31 unambiguous chars (no 0/o/1/l/i)
const PBKDF2_ITERATIONS = 100_000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function generateSlug(length: number): string {
	const clamped = Math.max(3, Math.min(16, Math.floor(length)));
	const maxUnbiased = Math.floor(256 / SLUG_ALPHABET.length) * SLUG_ALPHABET.length;
	const chars: string[] = [];
	const buf = new Uint8Array(clamped * 2);

	while (chars.length < clamped) {
		crypto.getRandomValues(buf);
		for (const byte of buf) {
			if (byte < maxUnbiased) {
				chars.push(SLUG_ALPHABET[byte % SLUG_ALPHABET.length]);
				if (chars.length === clamped) {
					break;
				}
			}
		}
	}
	return chars.join("");
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array | null {
	if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
		return null;
	}
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) {
		out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
}

function base64UrlEncode(bytes: Uint8Array): string {
	let binary = "";
	for (const b of bytes) {
		binary += String.fromCharCode(b);
	}
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(input: string): Uint8Array | null {
	try {
		const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
		const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
		const binary = atob(padded);
		const out = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) {
			out[i] = binary.charCodeAt(i);
		}
		return out;
	} catch {
		return null;
	}
}

export async function timingSafeEqualString(a: string, b: string): Promise<boolean> {
	const [hashA, hashB] = await Promise.all([
		crypto.subtle.digest("SHA-256", encoder.encode(a)),
		crypto.subtle.digest("SHA-256", encoder.encode(b)),
	]);
	return crypto.subtle.timingSafeEqual(hashA, hashB);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = new Uint8Array(16);
	crypto.getRandomValues(salt);
	const keyMaterial = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		"PBKDF2",
		false,
		["deriveBits"],
	);
	const derived = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			hash: "SHA-256",
			salt,
			iterations: PBKDF2_ITERATIONS,
		},
		keyMaterial,
		256,
	);
	return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const parts = stored.split("$");
	if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") {
		return false;
	}
	const iterations = Number.parseInt(parts[1], 10);
	const salt = hexToBytes(parts[2]);
	const expected = hexToBytes(parts[3]);
	if (
		!Number.isFinite(iterations) ||
		iterations < 10_000 ||
		iterations > 500_000 ||
		!salt ||
		!expected
	) {
		return false;
	}
	const keyMaterial = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		"PBKDF2",
		false,
		["deriveBits"],
	);
	const derived = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			hash: "SHA-256",
			salt,
			iterations,
		},
		keyMaterial,
		expected.byteLength * 8,
	);
	if (derived.byteLength !== expected.byteLength) {
		return false;
	}
	return crypto.subtle.timingSafeEqual(derived, expected);
}

async function importHmacKey(secret: string, purpose: string): Promise<CryptoKey> {
	return crypto.subtle.importKey(
		"raw",
		encoder.encode(`${purpose}:${secret}`),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign", "verify"],
	);
}

export async function signToken<T extends Record<string, unknown>>(
	payload: T,
	secret: string,
	purpose: string,
	ttlSeconds: number,
): Promise<string> {
	const body = {
		...payload,
		exp: Math.floor(Date.now() / 1000) + ttlSeconds,
	};
	const encodedPayload = base64UrlEncode(encoder.encode(JSON.stringify(body)));
	const key = await importHmacKey(secret, purpose);
	const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(encodedPayload));
	return `${encodedPayload}.${base64UrlEncode(new Uint8Array(sig))}`;
}

export async function verifyToken<T extends Record<string, unknown>>(
	token: string,
	secret: string,
	purpose: string,
): Promise<(T & { exp: number }) | null> {
	const dot = token.indexOf(".");
	if (dot <= 0 || dot !== token.lastIndexOf(".")) {
		return null;
	}
	const encodedPayload = token.slice(0, dot);
	const encodedSig = token.slice(dot + 1);
	const sigBytes = base64UrlDecode(encodedSig);
	if (!sigBytes) {
		return null;
	}
	const key = await importHmacKey(secret, purpose);
	const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(encodedPayload));
	if (!valid) {
		return null;
	}
	const payloadBytes = base64UrlDecode(encodedPayload);
	if (!payloadBytes) {
		return null;
	}
	try {
		const parsed = JSON.parse(decoder.decode(payloadBytes)) as T & { exp?: unknown };
		if (typeof parsed.exp !== "number" || parsed.exp <= Math.floor(Date.now() / 1000)) {
			return null;
		}
		return parsed as T & { exp: number };
	} catch {
		return null;
	}
}

export function utf8ByteLength(text: string): number {
	return encoder.encode(text).byteLength;
}

export function escapeHtml(input: string): string {
	return input
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}
