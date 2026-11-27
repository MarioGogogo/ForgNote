export const SCHEMA_STATEMENTS = [
	`CREATE TABLE IF NOT EXISTS notes (
		slug TEXT PRIMARY KEY,
		content TEXT NOT NULL,
		content_bytes INTEGER NOT NULL DEFAULT 0,
		version INTEGER NOT NULL DEFAULT 1,
		password_hash TEXT,
		is_readonly INTEGER NOT NULL DEFAULT 0,
		expires_at INTEGER,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at DESC)`,
	`CREATE INDEX IF NOT EXISTS idx_notes_expires_at ON notes(expires_at) WHERE expires_at IS NOT NULL`,
	`CREATE TABLE IF NOT EXISTS settings (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL,
		updated_at INTEGER NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS rate_limits (
		bucket_key TEXT PRIMARY KEY,
		count INTEGER NOT NULL,
		reset_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at)`,
] as const;

export async function ensureSchema(db: D1Database): Promise<void> {
	await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
}
