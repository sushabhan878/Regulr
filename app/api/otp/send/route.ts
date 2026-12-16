import { and, eq } from 'drizzle-orm';
import { after } from 'next/server';
import { db } from '@/db';
import { customers } from '@/db/schema';
import { badRequest, handler, notFound, ok, parseBody, serverError, tooMany } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getRestaurant } from '@/lib/data/restaurant';
import { getGuest } from '@/lib/data/guest';
import { sweepWhenDue } from '@/lib/housekeeping';
import { sendOtp } from '@/lib/otp';
import { otpSendSchema } from '@/lib/validation';
import { maskEmail } from '@/lib/utils';

export const POST = handler(async (req: Request) => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const { data, response } = await parseBody(req, otpSendSchema);
  if (response) return response;

  // Already-verified device on the same number: no code needed.
  const guest = await getGuest(r.id);
  if (guest?.mobile === data.mobile && guest.mobileVerifiedAt) {
    return ok({ status: 'already_verified' });
  }

  // Per-IP shield on top of the per-number limit inside sendOtp().
  const ip = await rateLimit(`otp:ip:${clientIp(req)}`, 12, 3600);
  if (!ip.ok) {
    return tooMany(
      'Too many verification requests from this network. Try again later.',
      ip.retryAfterSeconds,
    );
  }

  // Expired codes and spent rate-limit windows are swept from here, after the
  // response. This path already waits on an email, and it is the one that
  // creates most of those rows in the first place.
  sweepWhenDue(after);

  // Where the code goes. A number that has verified before has its email on
  // file, and the code goes there whatever was typed: otherwise anyone who
  // knows a guest's mobile number could have the code sent to their own
  // inbox and sign in as that guest. A new number uses the email typed.
  const known = await db.query.customers.findFirst({
    where: and(eq(customers.restaurantId, r.id), eq(customers.mobile, data.mobile)),
    columns: { email: true, mobileVerifiedAt: true },
  });
  if (known?.mobileVerifiedAt && !known.email) {
    return badRequest('Ask the restaurant for help signing in with these details.');
  }
  const target = known?.email ?? data.email;

  const result = await sendOtp(r.id, data.mobile, target, r.name);

  if (!result.ok) {
    if (result.reason === 'rate_limited') {
      const mins = Math.ceil((result.retryAfterSeconds ?? 3600) / 60);
      return tooMany(
        `Too many codes requested in the last hour. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
        result.retryAfterSeconds,
      );
    }
    return serverError('We could not email the code. Please check the address and try again.');
  }

  return ok({
    status: 'sent',
    expiresAt: result.expiresAt.toISOString(),
    /** Masked, so the guest can tell which inbox to check. */
    sentTo: maskEmail(target),
    /** True when the code went to the email already on file, not the one typed. */
    usedSavedEmail: known?.email != null && known.email !== data.email,
    /** Present only in local development, when emails print to the log. */
    devCode: result.devCode,
  });
});
