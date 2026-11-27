import { generateSlug, hashPassword, utf8ByteLength } from "./crypto.ts";

export interface NoteRow {
	slug: string;
	content: string;
	content_bytes: number;
	version: number;
	password_hash: string | null;
	is_readonly: number;
	expires_at: number | null;
	created_at: number;
	updated_at: number;
}

export interface AdminNoteSummary {
	slug: string;
	preview: string;
	contentBytes: number;
	version: number;
	hasPassword: boolean;
	isReadonly: boolean;
	expiresAt: number | null;
	createdAt: number;
	updatedAt: number;
}

const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function normalizeAdminPath(raw: string | undefined): string | null {
	if (!raw) {
		return null;
	}
	const trimmed = raw.trim().replace(/\/+$/g, "");
	if (!trimmed || trimmed === "/") {
		return null;
	}
	return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function validateSlug(
	rawSlug: string,
	reservedSlugs: string[],
	adminPath: string | null,
): string | null {
	const slug = rawSlug.trim();
	if (!SLUG_REGEX.test(slug)) {
		return null;
	}
	const lower = slug.toLowerCase();
	if (reservedSlugs.includes(lower)) {
		return null;
	}
	if (adminPath) {
		const adminSegment = adminPath.slice(1).split("/")[0]?.toLowerCase();
		if (adminSegment && lower === adminSegment) {
			return null;
		}
	}
	return slug;
}

export async function generateAvailableSlug(
	db: D1Database,
	length: number,
	reservedSlugs: string[],
	adminPath: string | null,
	nowMs = Date.now(),
): Promise<string> {
	for (let attempt = 0; attempt < 12; attempt++) {
		const candidate = generateSlug(attempt < 8 ? length : length + 1);
		if (!validateSlug(candidate, reservedSlugs, adminPath)) {
			continue;
		}
		const existing = await db
			.prepare("SELECT expires_at FROM notes WHERE slug = ?")
			.bind(candidate)
			.first<{ expires_at: number | null }>();
		if (!existing) {
			return candidate;
		}
		if (existing.expires_at !== null && existing.expires_at <= nowMs) {
			await db.prepare("DELETE FROM notes WHERE slug = ?").bind(candidate).run();
			return candidate;
		}
	}
	return generateSlug(Math.max(length + 2, 6));
}

export async function getNote(
	db: D1Database,
	slug: string,
	nowMs = Date.now(),
): Promise<NoteRow | null> {
	const row = await db
		.prepare(
			`SELECT slug, content, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at
			 FROM notes WHERE slug = ?`,
		)
		.bind(slug)
		.first<NoteRow>();

	if (!row) {
		return null;
	}
	if (row.expires_at !== null && row.expires_at <= nowMs) {
		await db.prepare("DELETE FROM notes WHERE slug = ?").bind(slug).run();
		return null;
	}
	return row;
}

export interface SaveNoteInput {
	slug: string;
	content: string;
	maxNoteBytes: number;
	defaultTtlSeconds: number;
	baseVersion?: number;
	force?: boolean;
	/** undefined = keep existing (or use defaultTtlSeconds on create), 0 = never expire, >0 = expire after N seconds */
	ttlSeconds?: number;
	isReadonly?: boolean;
	/** string = set new password, null = remove password, undefined = keep existing */
	password?: string | null;
	nowMs?: number;
}

export type SaveNoteResult =
	| { status: "saved"; note: NoteRow }
	| { status: "deleted" }
	| { status: "conflict"; current: NoteRow }
	| { status: "too_large"; maxBytes: number }
	| { status: "readonly"; current: NoteRow };

export async function saveNote(db: D1Database, input: SaveNoteInput): Promise<SaveNoteResult> {
	const nowMs = input.nowMs ?? Date.now();
	const bytes = utf8ByteLength(input.content);
	if (bytes > input.maxNoteBytes) {
		return { status: "too_large", maxBytes: input.maxNoteBytes };
	}

	const existing = await getNote(db, input.slug, nowMs);

	// Check readonly unless explicitly unlocking isReadonly=false
	if (existing && existing.is_readonly === 1 && input.isReadonly !== false) {
		return { status: "readonly", current: existing };
	}

	// Optimistic locking check
	if (
		!input.force &&
		typeof input.baseVersion === "number" &&
		((existing && existing.version !== input.baseVersion) || (!existing && input.baseVersion > 0))
	) {
		if (existing) {
			return { status: "conflict", current: existing };
		}
	}

	// Empty content deletes the note (unless user is specifically setting metadata on non-empty? No, empty = burn/recycle like note.ms)
	if (input.content.length === 0) {
		if (existing) {
			await db.prepare("DELETE FROM notes WHERE slug = ?").bind(input.slug).run();
		}
		return { status: "deleted" };
	}

	let expiresAt: number | null;
	if (typeof input.ttlSeconds === "number" && Number.isFinite(input.ttlSeconds)) {
		expiresAt = input.ttlSeconds <= 0 ? null : nowMs + Math.floor(input.ttlSeconds) * 1000;
	} else if (existing) {
		expiresAt = existing.expires_at;
	} else {
		expiresAt =
			input.defaultTtlSeconds <= 0 ? null : nowMs + Math.floor(input.defaultTtlSeconds) * 1000;
	}

	let passwordHash: string | null;
	if (input.password === null) {
		passwordHash = null;
	} else if (typeof input.password === "string" && input.password.length > 0) {
		passwordHash = await hashPassword(input.password);
	} else {
		passwordHash = existing?.password_hash ?? null;
	}

	const isReadonly =
		typeof input.isReadonly === "boolean"
			? input.isReadonly
				? 1
				: 0
			: (existing?.is_readonly ?? 0);

	if (!existing) {
		const inserted = await db
			.prepare(
				`INSERT INTO notes (slug, content, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at)
				 VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)
				 ON CONFLICT(slug) DO UPDATE SET
					content = excluded.content,
					content_bytes = excluded.content_bytes,
					version = notes.version + 1,
					password_hash = excluded.password_hash,
					is_readonly = excluded.is_readonly,
					expires_at = excluded.expires_at,
					updated_at = excluded.updated_at
				 RETURNING slug, content, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at`,
			)
			.bind(input.slug, input.content, bytes, passwordHash, isReadonly, expiresAt, nowMs, nowMs)
			.first<NoteRow>();
		return { status: "saved", note: inserted! };
	}

	const updated = await db
		.prepare(
			`UPDATE notes
			 SET content = ?, content_bytes = ?, version = version + 1, password_hash = ?, is_readonly = ?, expires_at = ?, updated_at = ?
			 WHERE slug = ? AND version = ?
			 RETURNING slug, content, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at`,
		)
		.bind(
			input.content,
			bytes,
			passwordHash,
			isReadonly,
			expiresAt,
			nowMs,
			input.slug,
			existing.version,
		)
		.first<NoteRow>();

	if (!updated) {
		const latest = await getNote(db, input.slug, nowMs);
		if (latest) {
			return { status: "conflict", current: latest };
		}
		return saveNote(db, { ...input, baseVersion: 0, force: true });
	}

	return { status: "saved", note: updated };
}

export async function deleteNote(db: D1Database, slug: string): Promise<boolean> {
	const result = await db.prepare("DELETE FROM notes WHERE slug = ?").bind(slug).run();
	return (result.meta.changes ?? 0) > 0;
}

export async function purgeExpiredNotes(db: D1Database, nowMs = Date.now()): Promise<number> {
	const result = await db
		.prepare("DELETE FROM notes WHERE expires_at IS NOT NULL AND expires_at <= ?")
		.bind(nowMs)
		.run();
	return result.meta.changes ?? 0;
}

export async function purgeAllNotes(db: D1Database): Promise<number> {
	const result = await db.prepare("DELETE FROM notes").run();
	return result.meta.changes ?? 0;
}

export async function listNotesForAdmin(
	db: D1Database,
	options: { search?: string; limit?: number; offset?: number; nowMs?: number },
): Promise<{
	notes: AdminNoteSummary[];
	stats: { totalNotes: number; totalBytes: number; expiredCount: number };
}> {
	const nowMs = options.nowMs ?? Date.now();
	const limit = Math.max(1, Math.min(200, options.limit ?? 50));
	const offset = Math.max(0, options.offset ?? 0);
	const search = (options.search ?? "").trim();

	const statsRow = await db
		.prepare(
			`SELECT
				COUNT(*) AS total_notes,
				COALESCE(SUM(content_bytes), 0) AS total_bytes,
				COALESCE(SUM(CASE WHEN expires_at IS NOT NULL AND expires_at <= ? THEN 1 ELSE 0 END), 0) AS expired_count
			 FROM notes`,
		)
		.bind(nowMs)
		.first<{ total_notes: number; total_bytes: number; expired_count: number }>();

	const query = search
		? db
				.prepare(
					`SELECT slug, substr(content, 1, 140) AS preview, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at
					 FROM notes
					 WHERE slug LIKE ? OR content LIKE ?
					 ORDER BY updated_at DESC
					 LIMIT ? OFFSET ?`,
				)
				.bind(`%${search}%`, `%${search}%`, limit, offset)
		: db
				.prepare(
					`SELECT slug, substr(content, 1, 140) AS preview, content_bytes, version, password_hash, is_readonly, expires_at, created_at, updated_at
					 FROM notes
					 ORDER BY updated_at DESC
					 LIMIT ? OFFSET ?`,
				)
				.bind(limit, offset);

	const { results } = await query.all<{
		slug: string;
		preview: string;
		content_bytes: number;
		version: number;
		password_hash: string | null;
		is_readonly: number;
		expires_at: number | null;
		created_at: number;
		updated_at: number;
	}>();

	return {
		notes: results.map((r) => ({
			slug: r.slug,
			preview: r.preview,
			contentBytes: r.content_bytes,
			version: r.version,
			hasPassword: Boolean(r.password_hash),
			isReadonly: r.is_readonly === 1,
			expiresAt: r.expires_at,
			createdAt: r.created_at,
			updatedAt: r.updated_at,
		})),
		stats: {
			totalNotes: statsRow?.total_notes ?? 0,
			totalBytes: statsRow?.total_bytes ?? 0,
			expiredCount: statsRow?.expired_count ?? 0,
		},
	};
}
