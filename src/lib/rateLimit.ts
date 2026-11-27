export interface RateLimitResult {
	allowed: boolean;
	count: number;
	limit: number;
	retryAfterSeconds: number;
}

export async function consumeRateLimit(
	db: D1Database,
	bucketKey: string,
	limit: number,
	windowSeconds: number,
	nowMs = Date.now(),
): Promise<RateLimitResult> {
	const nextResetAt = nowMs + windowSeconds * 1000;
	const row = await db
		.prepare(
			`INSERT INTO rate_limits (bucket_key, count, reset_at)
			 VALUES (?, 1, ?)
			 ON CONFLICT(bucket_key) DO UPDATE SET
				count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
				reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
			 RETURNING count, reset_at`,
		)
		.bind(bucketKey, nextResetAt, nowMs, nowMs, nextResetAt)
		.first<{ count: number; reset_at: number }>();

	const count = row?.count ?? 1;
	const resetAt = row?.reset_at ?? nextResetAt;
	const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));

	return {
		allowed: count <= limit,
		count,
		limit,
		retryAfterSeconds,
	};
}

export async function purgeStaleRateLimits(db: D1Database, nowMs = Date.now()): Promise<number> {
	const result = await db.prepare("DELETE FROM rate_limits WHERE reset_at <= ?").bind(nowMs).run();
	return result.meta.changes ?? 0;
}
