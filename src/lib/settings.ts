import { hashPassword } from "./crypto.ts";

export type AccessMode = "open" | "passcode" | "readonly";

export interface SiteSettings {
	siteTitle: string;
	defaultTtlSeconds: number;
	maxNoteBytes: number;
	writeRateLimitPerMin: number;
	slugLength: number;
	accessMode: AccessMode;
	sitePasscodeHash: string;
	reservedSlugs: string[];
}

export interface PublicSiteSettings {
	siteTitle: string;
	defaultTtlSeconds: number;
	maxNoteBytes: number;
	writeRateLimitPerMin: number;
	slugLength: number;
	accessMode: AccessMode;
	hasSitePasscode: boolean;
	reservedSlugs: string[];
}

export const DEFAULT_SETTINGS: SiteSettings = {
	siteTitle: "ForgNote",
	defaultTtlSeconds: 86_400, // 24 hours default for safe VM transfer
	maxNoteBytes: 262_144, // 256 KB
	writeRateLimitPerMin: 60,
	slugLength: 4,
	accessMode: "open",
	sitePasscodeHash: "",
	reservedSlugs: [
		"admin",
		"manage",
		"login",
		"api",
		"health",
		"robots.txt",
		"favicon.ico",
		"favicon.png",
		"favicon.svg",
		"logo.png",
		"apple-touch-icon.png",
	],
};

const VALID_ACCESS_MODES = new Set<AccessMode>(["open", "passcode", "readonly"]);

export function toPublicSettings(settings: SiteSettings): PublicSiteSettings {
	return {
		siteTitle: settings.siteTitle,
		defaultTtlSeconds: settings.defaultTtlSeconds,
		maxNoteBytes: settings.maxNoteBytes,
		writeRateLimitPerMin: settings.writeRateLimitPerMin,
		slugLength: settings.slugLength,
		accessMode: settings.accessMode,
		hasSitePasscode: settings.sitePasscodeHash.length > 0,
		reservedSlugs: settings.reservedSlugs,
	};
}

export async function getSettings(db: D1Database): Promise<SiteSettings> {
	const { results } = await db
		.prepare("SELECT key, value FROM settings")
		.all<{ key: string; value: string }>();

	const map = new Map<string, string>();
	for (const row of results) {
		map.set(row.key, row.value);
	}

	const parseIntClamped = (key: string, fallback: number, min: number, max: number): number => {
		const raw = map.get(key);
		if (raw === undefined) {
			return fallback;
		}
		const n = Number.parseInt(raw, 10);
		if (!Number.isFinite(n)) {
			return fallback;
		}
		return Math.max(min, Math.min(max, n));
	};

	const rawMode = map.get("accessMode") as AccessMode | undefined;
	const accessMode: AccessMode =
		rawMode && VALID_ACCESS_MODES.has(rawMode) ? rawMode : DEFAULT_SETTINGS.accessMode;

	let reservedSlugs = DEFAULT_SETTINGS.reservedSlugs;
	const rawReserved = map.get("reservedSlugs");
	if (rawReserved) {
		try {
			const parsed = JSON.parse(rawReserved) as unknown;
			if (Array.isArray(parsed)) {
				reservedSlugs = parsed
					.filter((x): x is string => typeof x === "string")
					.map((x) => x.trim().toLowerCase())
					.filter(Boolean);
			}
		} catch {
			// Fallback to default
		}
	}

	const siteTitle =
		(map.get("siteTitle") ?? DEFAULT_SETTINGS.siteTitle).trim().slice(0, 40) || "ForgNote";

	return {
		siteTitle,
		defaultTtlSeconds: parseIntClamped(
			"defaultTtlSeconds",
			DEFAULT_SETTINGS.defaultTtlSeconds,
			0,
			31_536_000,
		),
		maxNoteBytes: parseIntClamped("maxNoteBytes", DEFAULT_SETTINGS.maxNoteBytes, 1024, 1_048_576),
		writeRateLimitPerMin: parseIntClamped(
			"writeRateLimitPerMin",
			DEFAULT_SETTINGS.writeRateLimitPerMin,
			1,
			1000,
		),
		slugLength: parseIntClamped("slugLength", DEFAULT_SETTINGS.slugLength, 3, 12),
		accessMode,
		sitePasscodeHash: map.get("sitePasscodeHash") ?? "",
		reservedSlugs,
	};
}

export interface UpdateSettingsInput {
	siteTitle?: string;
	defaultTtlSeconds?: number;
	maxNoteBytes?: number;
	writeRateLimitPerMin?: number;
	slugLength?: number;
	accessMode?: AccessMode;
	newSitePasscode?: string;
	clearSitePasscode?: boolean;
	reservedSlugs?: string[];
}

export async function updateSettings(
	db: D1Database,
	input: UpdateSettingsInput,
	nowMs = Date.now(),
): Promise<SiteSettings> {
	const current = await getSettings(db);
	const updates = new Map<string, string>();

	if (typeof input.siteTitle === "string") {
		const cleaned = input.siteTitle.trim().slice(0, 40) || "ForgNote";
		updates.set("siteTitle", cleaned);
	}
	if (typeof input.defaultTtlSeconds === "number" && Number.isFinite(input.defaultTtlSeconds)) {
		const clamped = Math.max(0, Math.min(31_536_000, Math.floor(input.defaultTtlSeconds)));
		updates.set("defaultTtlSeconds", String(clamped));
	}
	if (typeof input.maxNoteBytes === "number" && Number.isFinite(input.maxNoteBytes)) {
		const clamped = Math.max(1024, Math.min(1_048_576, Math.floor(input.maxNoteBytes)));
		updates.set("maxNoteBytes", String(clamped));
	}
	if (
		typeof input.writeRateLimitPerMin === "number" &&
		Number.isFinite(input.writeRateLimitPerMin)
	) {
		const clamped = Math.max(1, Math.min(1000, Math.floor(input.writeRateLimitPerMin)));
		updates.set("writeRateLimitPerMin", String(clamped));
	}
	if (typeof input.slugLength === "number" && Number.isFinite(input.slugLength)) {
		const clamped = Math.max(3, Math.min(12, Math.floor(input.slugLength)));
		updates.set("slugLength", String(clamped));
	}
	if (input.clearSitePasscode) {
		updates.set("sitePasscodeHash", "");
	} else if (typeof input.newSitePasscode === "string" && input.newSitePasscode.trim().length > 0) {
		const hashed = await hashPassword(input.newSitePasscode.trim());
		updates.set("sitePasscodeHash", hashed);
	}
	if (input.accessMode && VALID_ACCESS_MODES.has(input.accessMode)) {
		const effectiveHash = updates.has("sitePasscodeHash")
			? (updates.get("sitePasscodeHash") ?? "")
			: current.sitePasscodeHash;
		if (input.accessMode === "passcode" && !effectiveHash) {
			throw new Error("请先设置全局写入口令，再切换到口令写入模式");
		}
		updates.set("accessMode", input.accessMode);
	}
	if (Array.isArray(input.reservedSlugs)) {
		const cleaned = Array.from(
			new Set(
				input.reservedSlugs
					.map((s) =>
						s
							.trim()
							.toLowerCase()
							.replace(/^\/+|\/+$/g, ""),
					)
					.filter((s) => s.length > 0 && s.length <= 64),
			),
		);
		updates.set("reservedSlugs", JSON.stringify(cleaned));
	}

	if (updates.size > 0) {
		const stmt = db.prepare(
			`INSERT INTO settings (key, value, updated_at)
			 VALUES (?, ?, ?)
			 ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
		);
		await db.batch(
			Array.from(updates.entries()).map(([key, value]) => stmt.bind(key, value, nowMs)),
		);
	}

	return getSettings(db);
}
