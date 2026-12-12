import { cookies } from 'next/headers';
import { after } from 'next/server';
import { badRequest, handler, notFound, ok, parseBody, serverError, tooMany } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getRestaurant } from '@/lib/data/restaurant';
import { sweepWhenDue } from '@/lib/housekeeping';
import { sendOtp } from '@/lib/otp';
import { otpSendSchema } from '@/lib/validation';
import { CUSTOMER_COOKIE, verifyCustomerToken } from '@/lib/session';

export const POST = handler(async (req: Request) => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const { data, response } = await parseBody(req, otpSendSchema);
  if (response) return response;

  // Already-verified device on the same number: no SMS needed.
  const jar = await cookies();
  const session = await verifyCustomerToken(jar.get(CUSTOMER_COOKIE)?.value);
  if (session?.mobile === data.mobile && session.restaurantId === r.id) {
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
  // response. This path already waits on an SMS, and it is the one that
  // creates most of those rows in the first place.
  sweepWhenDue(after);

  const result = await sendOtp(r.id, data.mobile, r.name);

  if (!result.ok) {
    if (result.reason === 'rate_limited') {
      const mins = Math.ceil((result.retryAfterSeconds ?? 3600) / 60);
      return tooMany(
        `You have requested 3 codes in the last hour. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
        result.retryAfterSeconds,
      );
    }
    return serverError('We could not send the code. Please check the number.');
  }

  return ok({
    status: 'sent',
    expiresAt: result.expiresAt.toISOString(),
    /** Present only when SMS_PROVIDER=console (local development). */
    devCode: result.devCode,
  });
});
