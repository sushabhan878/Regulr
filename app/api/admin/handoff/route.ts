import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants, users } from '@/db/schema';
import { hostServesSurface } from '@/lib/data/tenant';
import {
  ADMIN_COOKIE,
  adminCookieOptions,
  signAdminToken,
  verifyHandoffToken,
} from '@/lib/session';

export const dynamic = 'force-dynamic';

/**
 * The landing end of "Open dashboard" from the platform console.
 *
 * The ticket is checked, spent (a second use finds its jti already taken),
 * and the account behind it re-checked against the database: a platform admin
 * whose flag was removed in the last minute does not get in on an old ticket.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (!(await hostServesSurface('admin'))) return back('/wrong-address');

  const claims = await verifyHandoffToken(url.searchParams.get('token') ?? undefined);
  if (!claims) return back('/admin/login');

  // One use. The rate_limits table is a convenient keyed store with a primary
  // key; the row is harmless and old ones are swept with the rest.
  const spent = await db.execute(sql`
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (${`handoff:${claims.jti}`}, 1, now())
    ON CONFLICT (key) DO NOTHING
    RETURNING key
  `);
  if (((spent as unknown as { rows?: unknown[] }).rows ?? []).length === 0) {
    return back('/admin/login');
  }

  const [user, restaurant] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, claims.sub) }),
    db.query.restaurants.findFirst({ where: eq(restaurants.id, claims.restaurantId) }),
  ]);
  if (!user?.isActive || !user.isPlatformAdmin || !restaurant?.isActive) {
    return back('/admin/login');
  }

  const token = await signAdminToken({
    sub: user.id,
    email: user.email,
    name: user.name ?? undefined,
    restaurantId: restaurant.id,
    restaurantSlug: restaurant.slug,
    role: 'owner',
    platform: true,
  });

  const res = back('/admin');
  res.cookies.set(ADMIN_COOKIE, token, adminCookieOptions);
  // The ticket was in the address bar; keep it out of any Referer.
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
