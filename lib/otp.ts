/**
 * SMS OTP: 6 digits, 5-minute expiry, 5 verify attempts, 3 sends per number
 * per hour. Codes are stored only as a salted SHA-256 hash.
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { otpRequests } from '@/db/schema';
import { rateLimit } from './rate-limit';
import { otpPepper } from './secrets';
import { sendSms } from './sms';

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 3;

const hashCode = (code: string, mobile: string) =>
  createHash('sha256').update(`${code}:${mobile}:${otpPepper()}`).digest('hex');

export type SendOutcome =
  | { ok: true; expiresAt: Date; devCode?: string }
  | { ok: false; reason: 'rate_limited' | 'send_failed'; retryAfterSeconds?: number };

export async function sendOtp(
  restaurantId: string,
  mobile: string,
  restaurantName: string,
): Promise<SendOutcome> {
  // Keyed per restaurant as well as per number. Without the tenant in the key
  // a guest who signed in at one restaurant would arrive at the next one with
  // their hourly budget already spent.
  const limit = await rateLimit(
    `otp:send:${restaurantId}:${mobile}`,
    OTP_MAX_SENDS_PER_HOUR,
    3600,
  );
  if (!limit.ok) {
    return {
      ok: false,
      reason: 'rate_limited',
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

  // Any older pending code for this number is spent.
  await db
    .update(otpRequests)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(otpRequests.restaurantId, restaurantId),
        eq(otpRequests.mobile, mobile),
        isNull(otpRequests.consumedAt),
      ),
    );

  await db.insert(otpRequests).values({
    restaurantId,
    mobile,
    codeHash: hashCode(code, mobile),
    expiresAt,
  });

  const sent = await sendSms(
    mobile,
    `${code} is your verification code for ${restaurantName}. It expires in 5 minutes. Do not share it.`,
  );

  if (!sent.ok) return { ok: false, reason: 'send_failed' };

  // Returned only in a development build, and only when nothing is actually
  // sending the SMS. Both halves matter. SMS_PROVIDER defaults to `console`, so
  // without the NODE_ENV half a deployment that simply forgot to set it would
  // answer /api/otp/send with the live code for ANY mobile number handed to it -
  // anyone could then verify as that guest and read their name, date of birth
  // and order history. That is an account takeover, not a convenience, and it
  // would be invisible: the app would look and behave exactly as intended.
  const devCode =
    sent.provider === 'console' && process.env.NODE_ENV !== 'production'
      ? code
      : undefined;
  return { ok: true, expiresAt, devCode };
}

export type VerifyOutcome =
  | { ok: true }
  | { ok: false; reason: 'no_code' | 'expired' | 'too_many_attempts' | 'wrong_code' };

export async function verifyOtp(
  restaurantId: string,
  mobile: string,
  code: string,
): Promise<VerifyOutcome> {
  const row = await db.query.otpRequests.findFirst({
    where: and(
      eq(otpRequests.restaurantId, restaurantId),
      eq(otpRequests.mobile, mobile),
      isNull(otpRequests.consumedAt),
    ),
    orderBy: desc(otpRequests.createdAt),
  });

  if (!row) return { ok: false, reason: 'no_code' };
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };

  /*
   * Claim one of the five attempts.
   *
   * The test and the increment are a single statement on purpose. Read the
   * count, decide, then write it back and a burst of parallel guesses all read
   * the same number and all conclude they are within the limit - the cap says
   * five and the caller gets as many tries as it has open sockets. Postgres
   * takes a row lock for the duration of an UPDATE, so with the condition in
   * the WHERE clause exactly five of them can match, however they are timed,
   * and the sixth updates nothing and comes back empty.
   */
  const claimed = await db
    .update(otpRequests)
    .set({ attempts: sql`${otpRequests.attempts} + 1` })
    .where(and(eq(otpRequests.id, row.id), lt(otpRequests.attempts, OTP_MAX_ATTEMPTS)))
    .returning({ attempts: otpRequests.attempts });

  if (claimed.length === 0) return { ok: false, reason: 'too_many_attempts' };

  const given = Buffer.from(hashCode(code, mobile), 'hex');
  const stored = Buffer.from(row.codeHash, 'hex');
  const match = given.length === stored.length && timingSafeEqual(given, stored);

  if (!match) return { ok: false, reason: 'wrong_code' };

  await db
    .update(otpRequests)
    .set({ consumedAt: new Date() })
    .where(eq(otpRequests.id, row.id));

  return { ok: true };
}

/* Expired codes are swept by lib/housekeeping.ts, which the send route calls
 * after the response. A `pruneOtps` used to live here and nothing ever called
 * it, so nothing was ever pruned. */
