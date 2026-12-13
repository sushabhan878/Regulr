import { fail, handler, ok, tooMany } from '@/lib/api';
import { landingAllowedHere } from '@/lib/platform/landing';
import { checkSlug } from '@/lib/platform/slug';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** The live "is this address free?" check behind the Get started form. */
export const GET = handler(async (req: Request) => {
  if (!(await landingAllowedHere())) return fail(404, 'not_found', 'Not found.');

  // Generous for typing, but not a free way to list every restaurant.
  const limit = await rateLimit(`signup:check:${clientIp(req)}`, 60, 60);
  if (!limit.ok) return tooMany('Slow down a little.', limit.retryAfterSeconds);

  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  return ok({ data: await checkSlug(slug.slice(0, 80)) });
});
