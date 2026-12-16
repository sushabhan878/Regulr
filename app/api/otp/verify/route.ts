import { cookies } from 'next/headers';
import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { customers } from '@/db/schema';
import { badRequest, handler, notFound, ok, parseBody, tooMany } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getRestaurant } from '@/lib/data/restaurant';
import { isBirthdayWeek } from '@/lib/offers';
import { verifyOtp } from '@/lib/otp';
import { otpVerifySchema } from '@/lib/validation';
import {
  CUSTOMER_COOKIE,
  customerCookieOptions,
  signCustomerToken,
} from '@/lib/session';

const MESSAGES = {
  no_code: 'Request a code first.',
  expired: 'That code expired. Send a new one.',
  too_many_attempts: 'Too many wrong attempts. Request a fresh code.',
  wrong_code: 'That code is not right. Check and try again.',
} as const;

export const POST = handler(async (req: Request) => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const { data, response } = await parseBody(req, otpVerifySchema);
  if (response) return response;

  const ip = await rateLimit(`otp:verify:${clientIp(req)}`, 30, 3600);
  if (!ip.ok) {
    return tooMany('Too many attempts. Try again later.', ip.retryAfterSeconds);
  }

  const outcome = await db.transaction(async (tx) => {
    const result = await verifyOtp(r.id, data.mobile, data.code, tx);
    if (!result.ok) return { reason: result.reason } as const;
    if (!result.email) return { reason: 'no_code' } as const;

    const now = new Date();
    const [customer] = await tx.insert(customers).values({
      restaurantId: r.id,
      name: data.name,
      mobile: data.mobile,
      email: result.email,
      dob: data.dob ?? null,
      mobileVerifiedAt: now,
    }).onConflictDoUpdate({
      target: [customers.restaurantId, customers.mobile],
      set: {
        name: data.name,
        dob: sql`coalesce(${data.dob ?? null}, ${customers.dob})`,
        email: result.email,
        mobileVerifiedAt: now,
        updatedAt: now,
      },
      // A code for a different address cannot sign in to an existing account.
      setWhere: or(eq(customers.email, result.email), and(isNull(customers.email), isNull(customers.mobileVerifiedAt))),
    }).returning();
    return customer ? { customer } as const : { reason: 'no_code' } as const;
  });
  if (!outcome.customer) {
    return badRequest(MESSAGES[outcome.reason], { code: MESSAGES[outcome.reason] });
  }
  const { customer } = outcome;

  const token = await signCustomerToken({
    sub: customer.id,
    mobile: customer.mobile,
    name: customer.name,
    restaurantId: r.id,
  });

  const jar = await cookies();
  jar.set(CUSTOMER_COOKIE, token, customerCookieOptions);

  return ok({
    status: 'verified',
    customer: {
      id: customer.id,
      name: customer.name,
      mobile: customer.mobile,
      email: customer.email,
      dob: customer.dob,
      visitCount: customer.visitCount,
      isReturning: customer.visitCount > 0,
      isBirthdayWeek: isBirthdayWeek(customer.dob),
    },
  });
});
