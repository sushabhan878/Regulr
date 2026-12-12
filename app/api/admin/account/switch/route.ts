import { cookies } from 'next/headers';
import { fail, handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { membershipFor } from '@/lib/data/accounts';
import { ADMIN_COOKIE, adminCookieOptions, signAdminToken } from '@/lib/session';
import { switchRestaurantSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * Move this session to another restaurant the same person holds.
 *
 * The requested id is checked against their own memberships before the cookie
 * is re-signed - the body is a request, never the authority.
 */
export const POST = handler(async (req: Request) => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, switchRestaurantSchema);
  if (response) return response;

  const membership = await membershipFor(
    { id: ctx.session.sub, isPlatformAdmin: Boolean(ctx.session.platform) },
    data.restaurantId,
  );
  if (!membership) {
    return fail(403, 'forbidden', 'You do not have access to that restaurant.');
  }

  const token = await signAdminToken({
    ...ctx.session,
    restaurantId: membership.restaurantId,
    restaurantSlug: membership.slug,
    role: membership.role,
  });

  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, adminCookieOptions);

  return ok({ status: 'switched', restaurant: { name: membership.name } });
});
