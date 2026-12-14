import { cookies } from 'next/headers';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { customers } from '@/db/schema';
import { badRequest, handler, notFound, ok, parseBody, tooMany } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getRestaurant } from '@/lib/data/restaurant';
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

  const result = await verifyOtp(r.id, data.mobile, data.code);
  if (!result.ok) {
    return badRequest(MESSAGES[result.reason], { code: MESSAGES[result.reason] });
  }

  const now = new Date();

  // Upsert the customer on (restaurant, mobile).
  const existing = await db.query.customers.findFirst({
    where: and(
      eq(customers.restaurantId, r.id),
      eq(customers.mobile, data.mobile),
    ),
  });

  const customer = existing
    ? (
        await db
          .update(customers)
          .set({
            name: data.name,
            // Left as it was when the guest skips the optional birthday.
            dob: data.dob ?? existing.dob,
            // The first verified email sticks; later codes go to it.
            email: existing.email ?? result.email,
            mobileVerifiedAt: now,
            updatedAt: now,
          })
          .where(eq(customers.id, existing.id))
          .returning()
      )[0]
    : (
        await db
          .insert(customers)
          .values({
            restaurantId: r.id,
            name: data.name,
            mobile: data.mobile,
            email: result.email,
            dob: data.dob ?? null,
            mobileVerifiedAt: now,
            marketingConsent: true,
          })
          .returning()
      )[0];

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
      dob: customer.dob,
      visitCount: customer.visitCount,
      isReturning: customer.visitCount > 0,
    },
  });
});
