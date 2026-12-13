import { db } from '@/db';
import { signups } from '@/db/schema';
import { badRequest, fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { normalizeEmail } from '@/lib/data/accounts';
import { checkSlug } from '@/lib/platform/slug';
import { landingAllowedHere } from '@/lib/platform/landing';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { signupSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * Save a Get started request. Nothing is created: the platform console turns
 * it into a restaurant. When a payment provider is chosen, paying happens
 * between this and that.
 */
export const POST = handler(async (req: Request) => {
  if (!(await landingAllowedHere())) return fail(404, 'not_found', 'Not found.');

  const limit = await rateLimit(`signup:ip:${clientIp(req)}`, 5, 60 * 60);
  if (!limit.ok) return tooMany('Too many requests. Try again in an hour.', limit.retryAfterSeconds);

  const { data, response } = await parseBody(req, signupSchema);
  if (response) return response;

  // The honeypot: a person never sees this field. Answer as if it worked, so
  // a bot learns nothing.
  if (data.website) return ok({ status: 'received' });

  const slug = await checkSlug(data.slug);
  if (!slug.available) return badRequest(slug.reason, { slug: slug.reason });

  await db.insert(signups).values({
    restaurantName: data.restaurantName,
    slug: slug.slug,
    ownerName: data.ownerName,
    email: normalizeEmail(data.email),
    phone: data.phone,
    city: data.city || null,
    message: data.message || null,
  });

  return ok({ status: 'received' });
});
