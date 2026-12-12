import { cookies, headers } from 'next/headers';
import { fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { resolveCustomDomain } from '@/lib/data/domains';
import { hostServesSurface } from '@/lib/data/tenant';
import { readHost } from '@/lib/hostnames';
import {
  authenticate,
  ensureBootstrapOwner,
  touchLastLogin,
  userCount,
} from '@/lib/data/accounts';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { ADMIN_COOKIE, adminCookieOptions, signAdminToken } from '@/lib/session';
import { loginSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const POST = handler(async (req: Request) => {
  if (!(await hostServesSurface('admin'))) {
    return fail(404, 'not_found', 'There is no dashboard at this address.');
  }
  const { data, response } = await parseBody(req, loginSchema);
  if (response) return response;

  // Two limits, because one of them alone is not enough.
  //
  // Per network, 5 per 15 minutes, per the PRD: that stops someone working
  // through many passwords for one account from one place.
  //
  // Per account, 10 per hour: that stops the same thing done from a thousand
  // addresses, which is what credential stuffing actually looks like and which
  // an IP limit never sees. The email is lower-cased so the two spellings of
  // one address share a budget.
  const attempt = [
    await rateLimit(`admin:login:ip:${clientIp(req)}`, 5, 15 * 60),
    await rateLimit(`admin:login:email:${data.email.trim().toLowerCase()}`, 10, 3600),
  ];
  const blocked = attempt.find((a) => !a.ok);
  if (blocked) {
    const mins = Math.ceil(blocked.retryAfterSeconds / 60);
    return tooMany(
      `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
      blocked.retryAfterSeconds,
    );
  }

  // First run on a deployment that still has only env credentials: turn them
  // into a real account. Bounded by the users table being empty, so this is a
  // one-time migration and not a standing back door.
  if ((await userCount()) === 0) await ensureBootstrapOwner();

  const auth = await authenticate(data.email, data.password);
  if (!auth.ok) {
    // Deliberately vague: never reveal which half was wrong, or whether the
    // account exists at all.
    return fail(401, 'invalid_credentials', 'Those details do not match.');
  }

  // Which restaurant is this session for?
  //
  // The hostname decides when it names one: signing in at
  // admin-spice-route.example.com can only ever produce a session for Spice
  // Route, whatever the browser asked for in the body. That is what keeps one
  // tenant's admin address from issuing another tenant's session.
  const pinned = await pinnedRestaurant();

  if (pinned) {
    const match = auth.memberships.find(
      (m) => m.restaurantId === pinned || m.slug === pinned,
    );
    if (!match) {
      // Deliberately the same answer as a wrong password: on a per-restaurant
      // address, "your details are right but you work elsewhere" would tell a
      // stranger that the account exists.
      return fail(401, 'invalid_credentials', 'Those details do not match.');
    }
    return signIn(auth, match);
  }

  // The shared portal, or a deployment with no platform domain: one membership
  // answers itself, and a group with several outlets picks. The pick is
  // checked against their own memberships rather than trusted.
  const chosen = data.restaurantId
    ? auth.memberships.find((m) => m.restaurantId === data.restaurantId)
    : auth.memberships.length === 1
      ? auth.memberships[0]
      : undefined;

  if (!chosen) {
    if (data.restaurantId) {
      return fail(403, 'forbidden', 'You do not have access to that restaurant.');
    }
    return ok({
      status: 'choose_restaurant',
      restaurants: auth.memberships.map((m) => ({
        id: m.restaurantId,
        name: m.name,
        slug: m.slug,
        logoUrl: m.logoUrl,
        role: m.role,
      })),
    });
  }

  return signIn(auth, chosen);
});

/* -------------------------------- helpers -------------------------------- */

type Authenticated = Extract<Awaited<ReturnType<typeof authenticate>>, { ok: true }>;

async function signIn(auth: Authenticated, chosen: Authenticated['memberships'][number]) {
  const token = await signAdminToken({
    sub: auth.user.id,
    email: auth.user.email,
    name: auth.user.name ?? undefined,
    restaurantId: chosen.restaurantId,
    restaurantSlug: chosen.slug,
    role: chosen.role,
    platform: auth.user.isPlatformAdmin || undefined,
  });

  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, adminCookieOptions);
  await touchLastLogin(auth.user.id);

  return ok({ status: 'signed_in', restaurant: { name: chosen.name } });
}

/**
 * The restaurant this hostname is for - a slug for a platform address, an id
 * for a connected custom domain - or null on the shared portal and in
 * development, where one origin serves everything.
 */
async function pinnedRestaurant(): Promise<string | null> {
  const host = (await headers()).get('host');
  const role = readHost(host);

  if (role.kind === 'tenant') return role.slug;

  if (role.kind === 'foreign') {
    const hostname = (host ?? '').toLowerCase().split(':')[0];
    const hit = hostname ? await resolveCustomDomain(hostname) : null;
    return hit?.restaurantId ?? null;
  }

  return null;
}
