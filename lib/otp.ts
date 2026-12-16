/**
 * Guest verification codes, sent by email from the platform's no-reply
 * address: 6 digits, 5-minute expiry, 5 verify attempts, 3 sends per number
 * and 5 per email address per hour. Codes are stored only as a salted
 * SHA-256 hash. The mobile number is still the guest's identity; the email is
 * only where the code goes (the send route decides which address).
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { otpRequests } from '@/db/schema';
import { sendEmail } from './email';
import { otpEmail } from './otp-email';
import { rateLimit } from './rate-limit';
import { otpPepper } from './secrets';

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 3;
export const OTP_MAX_SENDS_PER_EMAIL_PER_HOUR = 5;

const hashCode = (code: string, mobile: string) =>
  createHash('sha256').update(`${code}:${mobile}:${otpPepper()}`).digest('hex');

export type SendOutcome =
  | { ok: true; expiresAt: Date; devCode?: string }
  | { ok: false; reason: 'rate_limited' | 'send_failed'; retryAfterSeconds?: number };

export async function sendOtp(
  restaurantId: string,
  mobile: string,
  email: string,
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
    return { ok: false, reason: 'rate_limited', retryAfterSeconds: limit.retryAfterSeconds };
  }

  // And per address, across numbers: otherwise cycling through phone numbers
  // would turn this into a way to flood someone's inbox.
  const perEmail = await rateLimit(`otp:email:${email}`, OTP_MAX_SENDS_PER_EMAIL_PER_HOUR, 3600);
  if (!perEmail.ok) {
    return { ok: false, reason: 'rate_limited', retryAfterSeconds: perEmail.retryAfterSeconds };
  }

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

  await db.transaction(async (tx) => {
    // Resends for one number must replace the previous code in sequence.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`otp:${restaurantId}:${mobile}`}, 0))`);
    await tx.update(otpRequests).set({ consumedAt: new Date() }).where(and(
      eq(otpRequests.restaurantId, restaurantId),
      eq(otpRequests.mobile, mobile),
      isNull(otpRequests.consumedAt),
    ));
    await tx.insert(otpRequests).values({
      restaurantId,
      mobile,
      email,
      codeHash: hashCode(code, mobile),
      expiresAt,
    });
  });

  const sent = await sendEmail(
    otpEmail({ to: email, code, restaurantName, minutes: OTP_TTL_SECONDS / 60 }),
  );

  if (!sent.ok) return { ok: false, reason: 'send_failed' };

  // Returned only in a development build, and only when nothing is actually
  // sending the email. Both halves matter: without the NODE_ENV half, a
  // deployment that printed emails to the log would answer /api/otp/send with
  // the live code for ANY mobile number handed to it - anyone could then
  // verify as that guest and read their name, date of birth and order
  // history. That is an account takeover, not a convenience, and it would be
  // invisible: the app would look and behave exactly as intended.
  const devCode =
    sent.provider === 'console' && process.env.NODE_ENV !== 'production'
      ? code
      : undefined;
  return { ok: true, expiresAt, devCode };
}

export type VerifyOutcome =
  | { ok: true; email: string | null }
  | { ok: false; reason: 'no_code' | 'expired' | 'too_many_attempts' | 'wrong_code' };

export async function verifyOtp(
  restaurantId: string,
  mobile: string,
  code: string,
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
): Promise<VerifyOutcome> {
  const row = await tx.query.otpRequests.findFirst({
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
  const claimed = await tx
    .update(otpRequests)
    .set({ attempts: sql`${otpRequests.attempts} + 1` })
    .where(and(
      eq(otpRequests.id, row.id),
      lt(otpRequests.attempts, OTP_MAX_ATTEMPTS),
      isNull(otpRequests.consumedAt),
      gt(otpRequests.expiresAt, new Date()),
    ))
    .returning({ attempts: otpRequests.attempts });

  if (claimed.length === 0) return { ok: false, reason: 'too_many_attempts' };

  const given = Buffer.from(hashCode(code, mobile), 'hex');
  const stored = Buffer.from(row.codeHash, 'hex');
  const match = given.length === stored.length && timingSafeEqual(given, stored);

  if (!match) return { ok: false, reason: 'wrong_code' };

  await tx
    .update(otpRequests)
    .set({ consumedAt: new Date() })
    .where(eq(otpRequests.id, row.id));

  // The address the code went to, from the server's own record: the browser
  // never gets to say which email it proved.
  return { ok: true, email: row.email };
}

/* Expired codes are swept by lib/housekeeping.ts, which the send route calls
 * after the response. A `pruneOtps` used to live here and nothing ever called
 * it, so nothing was ever pruned. */
