/**
 * Which restaurant is this request for?
 *
 * The guest app used to read `RESTAURANT_SLUG` from the environment, which
 * made one deployment serve exactly one restaurant. It now reads the hostname,
 * resolved once by the middleware and forwarded on an internal header.
 *
 * Three ways a hostname names a restaurant, in order:
 *   1. A platform address, by shape:  menu-spice-route.example.com
 *   2. A custom domain the owner connected and verified, from the database.
 *   3. Nothing at all - and then it matters whether this deployment is
 *      multi-tenant. With PLATFORM_DOMAIN set, an unrecognised hostname is
 *      somebody's stray DNS record and the answer is 404. Without it, the
 *      deployment serves the single restaurant named by RESTAURANT_SLUG, which
 *      is what local development and a one-restaurant install rely on.
 *
 * That last distinction is the whole reason this returns an outcome rather
 * than just a nullable restaurant: "no restaurant for this hostname" and "this
 * database has not been seeded" need different answers, and conflating them
 * would have every unclaimed hostname showing a setup error - or worse, the
 * first restaurant's menu.
 */
import { headers } from 'next/headers';
import { cache } from 'react';
import type { Restaurant, Surface } from '@/db/schema';
import { normalizeHost, platformDomain, readHost } from '@/lib/hostnames';
import {
  HOST_ROLE_HEADER,
  SURFACE_HEADER,
  TENANT_SLUG_HEADER,
} from '@/lib/tenant-headers';
import { resolveCustomDomain } from './domains';
import { getRestaurantById, getRestaurantBySlug } from './restaurant';
import { singleRestaurantOrigin } from './urls';

function isSingleRestaurantHost(hostname: string): boolean {
  if (platformDomain()) return false;
  const origin = URL.canParse(singleRestaurantOrigin()) ? new URL(singleRestaurantOrigin()) : null;
  return origin !== null && hostname === normalizeHost(origin.hostname);
}

/**
 * Is this restaurant's account switched on?
 *
 * `isActive` used to be honoured only by the dashboard, which meant switching a
 * restaurant off left every public surface running: the menu still served, the
 * hosted website still rendered, and `/api/orders` still took orders. The flag
 * read like an off switch and was really a dashboard preference.
 *
 * It is enforced here because this is the single place a hostname becomes a
 * restaurant, so the guest app, the public website, the QR landing and every
 * guest API inherit it at once. A switched-off restaurant is reported exactly
 * like a hostname nobody holds - a 404 - and deliberately so: "this restaurant
 * has been suspended" on a public page would tell the street something the
 * owner has not agreed to make public.
 *
 * The dashboard is unaffected. It resolves its restaurant from the signed
 * session, not the hostname (see requireRestaurantById), so an owner can still
 * sign in while their public pages are dark.
 *
 * One caveat for whoever wires a switch to this. The restaurant row is cached
 * for 300 seconds (lib/data/restaurant.ts), and that cache outlives a restart
 * because `unstable_cache` persists under .next/cache. Flipping the column
 * straight in the database therefore takes up to five minutes to show up.
 * Anything that switches a restaurant off must call
 * `revalidateTag(TAGS.restaurant)`, the way the admin routes already do, or the
 * pages stay up after the switch has been thrown.
 */
const servable = (r: Restaurant | null | undefined): Restaurant | null =>
  r && r.isActive ? r : null;

export type TenantOutcome =
  /** Found it. */
  | { kind: 'found'; restaurant: Restaurant; surface: Surface; hostname: string }
  /** The hostname named a restaurant that does not exist, or named none at
   *  all on a multi-tenant deployment. A 404. */
  | { kind: 'unclaimed'; hostname: string; surface: Surface }
  /** Single-restaurant mode and the database has nothing in it. A setup error. */
  | { kind: 'unseeded'; slug: string; surface: Surface; hostname: string };

/**
 * Resolve the tenant for the current request.
 *
 * Not wrapped in `unstable_cache`: it calls `headers()`, which a cached
 * function may not do. The two lookups it delegates to are each cached, so
 * this costs no extra query per request.
 */
export const currentTenant = cache(async function currentTenant(): Promise<TenantOutcome> {
  const h = await headers();
  const hostname = normalizeHost(h.get('host'));
  const role = h.get(HOST_ROLE_HEADER);
  const surface = (h.get(SURFACE_HEADER) as Surface | null) ?? 'menu';

  // 1. A platform address. The slug came from middleware, which read it off
  //    the hostname - never from anything the client can set.
  const slug = h.get(TENANT_SLUG_HEADER);
  if (slug) {
    const restaurant = servable(await getRestaurantBySlug(slug));
    // A well-formed address for a slug nobody holds. Not a setup problem:
    // somebody has a DNS record or a stale QR code pointing at a restaurant
    // that was never created or has since gone.
    return restaurant
      ? { kind: 'found', restaurant, surface, hostname }
      : { kind: 'unclaimed', hostname, surface };
  }

  // 2. A custom domain. Verified rows only; see lib/data/domains.ts.
  if (role === 'foreign' && hostname) {
    const hit = await resolveCustomDomain(hostname);
    if (hit) {
      const restaurant = servable(await getRestaurantById(hit.restaurantId));
      if (restaurant) {
        return { kind: 'found', restaurant, surface: hit.surface, hostname };
      }
    }
  }

  // 3. Nothing recognised the hostname.
  //
  //    On a multi-tenant deployment that is the end of it. Falling back to
  //    RESTAURANT_SLUG here would mean ANY hostname pointed at this server
  //    served the fallback restaurant's menu - someone else's branding on a
  //    domain they do not control.
  if (role !== 'local' && !isSingleRestaurantHost(hostname)) {
    return { kind: 'unclaimed', hostname, surface };
  }

  // Single-restaurant mode, or local development.
  const fallback = process.env.RESTAURANT_SLUG || 'demo';
  const restaurant = await getRestaurantBySlug(fallback);
  // An empty database is a setup problem and says so; a restaurant that exists
  // but is switched off is a 404, the same as on any other address.
  if (!restaurant) return { kind: 'unseeded', slug: fallback, surface, hostname };
  if (!restaurant.isActive) return { kind: 'unclaimed', hostname, surface };
  return { kind: 'found', restaurant, surface, hostname };
});

/** The surface alone, for code that only needs to know which site it is on. */
export async function currentSurface(): Promise<Surface> {
  const h = await headers();
  return (h.get(SURFACE_HEADER) as Surface | null) ?? 'menu';
}

export { readHost };

/* --------------------------- surface enforcement -------------------------- */

/**
 * Is the current hostname allowed to serve this surface?
 *
 * Middleware keeps the two sites apart for the platform's own hostnames, which
 * it recognises by shape alone. It cannot do the same for a CUSTOM domain:
 * that needs a database lookup, and middleware runs at the edge where our
 * driver cannot reach it.
 *
 * So the check happens here instead, in the Node runtime, on the same cached
 * lookup the page already pays for. Without it a domain connected as a guest
 * menu would also answer on /admin - not a data leak, since the session is
 * still required and still tenant-scoped, but it would put a sign-in page on a
 * hostname whose owner asked for a menu.
 */
export async function hostServesSurface(expected: Surface): Promise<boolean> {
  const h = await headers();
  const role = h.get(HOST_ROLE_HEADER);

  // Development and the bare platform domain serve everything.
  if (role === 'local' || role === 'platform' || !role) return true;

  // The shared portal is admin-only, and middleware has already enforced that.
  if (role === 'portal') return expected === 'admin';

  // A platform address: the surface is in the header middleware set.
  const surface = h.get(SURFACE_HEADER) as Surface | null;
  if (role === 'tenant') return surface === expected;

  // A custom domain. Only a verified row answers, and only for its own
  // surface.
  const hostname = normalizeHost(h.get('host'));
  if (!hostname) return false;
  const hit = await resolveCustomDomain(hostname);
  return hit ? hit.surface === expected : isSingleRestaurantHost(hostname);
}

/** Renders the 404 page when the hostname is for the other site. */
export async function requireSurface(expected: Surface): Promise<void> {
  if (await hostServesSurface(expected)) return;
  const { notFound } = await import('next/navigation');
  notFound();
}
