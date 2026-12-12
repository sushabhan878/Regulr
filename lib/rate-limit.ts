/**
 * Fixed-window rate limiting, stored in Postgres.
 *
 * Serverless instances do not share memory, so an in-process Map would let an
 * attacker simply get a cold lambda. One upsert per check is cheap and correct.
 */
import { sql } from 'drizzle-orm';
import { db } from '@/db';

export type LimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<LimitResult> {
  const rows = await db.execute(sql`
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE
      SET count = CASE
            WHEN rate_limits.window_start
                 < now() - make_interval(secs => ${windowSeconds})
            THEN 1
            ELSE rate_limits.count + 1
          END,
          window_start = CASE
            WHEN rate_limits.window_start
                 < now() - make_interval(secs => ${windowSeconds})
            THEN now()
            ELSE rate_limits.window_start
          END
    RETURNING count,
      GREATEST(0, ${windowSeconds} - EXTRACT(EPOCH FROM (now() - window_start)))::int AS retry_after
  `);

  const row = (rows.rows?.[0] ?? {}) as { count?: number; retry_after?: number };
  const count = Number(row.count ?? 1);
  const retryAfter = Number(row.retry_after ?? windowSeconds);

  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: retryAfter,
  };
}

/**
 * Best-effort IP for rate-limit keys.
 *
 * `x-forwarded-for` is a list the client can start: a request arriving with
 * one already set has the attacker's value at the front, and the proxy
 * appends. This reads the first entry, which is right behind a platform that
 * overwrites the header rather than appending to it (Vercel and Cloudflare
 * both do), and spoofable behind anything that does not - a fresh bucket per
 * request, so every per-IP limit here becomes decorative.
 *
 * Deploying anywhere else means either putting a proxy in front that rewrites
 * the header, or counting back from the end of the list by however many hops
 * are trusted. The per-number and per-restaurant limits do not depend on this
 * and hold either way; the per-IP ones are the second lock on the door.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    h.get('cf-connecting-ip') ||
    'unknown'
  );
}
