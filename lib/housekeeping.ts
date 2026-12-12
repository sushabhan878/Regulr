/**
 * The two tables that only ever grow.
 *
 * `otp_requests` keeps one row per code ever sent, each holding a mobile
 * number, and `rate_limits` keeps one row per key ever used - per guest, per
 * IP, per email. Neither is read once its window has passed, and nothing was
 * deleting either: `pruneOtps` had been written for exactly this and never
 * called from anywhere, so a year of service meant a year of guests' phone
 * numbers kept for no purpose. Keeping personal data longer than it is useful
 * is a liability rather than a feature.
 *
 * Both deletes are indexed and touch only rows past their usefulness, so this
 * stays cheap however long it has been. It runs from `after()`, which Next
 * executes once the response has gone out, so no guest waits for it.
 */
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { otpRequests, rateLimits } from '@/db/schema';

/** A code is dead long before this; two days is room for inspecting a problem. */
const OTP_KEEP = '2 days';
/** The longest window any caller asks for is an hour. A day is generous. */
const LIMIT_KEEP = '1 day';

const EVERY_MS = 30 * 60 * 1000;

/**
 * When this instance last swept. Module state, so it resets on a cold start
 * and a fleet of instances will sweep more often than every half hour between
 * them. That is the right trade: the alternative is a lock table to coordinate
 * two DELETEs that cost less than the coordination would.
 */
let lastSweep = 0;

export type SweepResult = { otps: number; limits: number };

/** Delete what is past its usefulness. Returns how many rows went. */
export async function sweep(): Promise<SweepResult> {
  const otps = await db
    .delete(otpRequests)
    .where(sql`${otpRequests.createdAt} < now() - ${sql.raw(`interval '${OTP_KEEP}'`)}`);
  const limits = await db
    .delete(rateLimits)
    .where(sql`${rateLimits.windowStart} < now() - ${sql.raw(`interval '${LIMIT_KEEP}'`)}`);

  return {
    otps: rowCount(otps),
    limits: rowCount(limits),
  };
}

/**
 * Sweep if it is due, after the response. Safe to call on any request: it
 * returns immediately when it is not time, and a failure is logged rather than
 * thrown - housekeeping must never turn a working request into an error.
 */
export function sweepWhenDue(after: (task: () => Promise<void>) => void): void {
  const now = Date.now();
  if (now - lastSweep < EVERY_MS) return;
  lastSweep = now;

  after(async () => {
    try {
      const result = await sweep();
      if (result.otps || result.limits) {
        // eslint-disable-next-line no-console
        console.log(
          `[housekeeping] removed ${result.otps} expired codes, ${result.limits} rate-limit rows`,
        );
      }
    } catch (err) {
      console.error('[housekeeping] sweep failed', err);
    }
  });
}

/** Both drivers report affected rows; neither types it the same way. */
const rowCount = (res: unknown): number =>
  Number((res as { rowCount?: number; rowsAffected?: number } | null)?.rowCount ?? 0);
