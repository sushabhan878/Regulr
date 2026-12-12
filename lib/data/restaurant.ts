import { unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants, type GamesConfig, type Restaurant } from '@/db/schema';
import { TAGS } from '@/lib/cache';

export const DEFAULT_GAMES_CONFIG: GamesConfig = {
  enabled: ['memory', '2048', 'tictactoe', 'snake', 'stack', 'scramble'],
  spin: { enabled: true, cooldownHours: 24, prizes: [] },
};

/**
 * Cached restaurant profile. Nothing reads its timestamp columns as Dates, so
 * Next serialising the cache entry is harmless here.
 */
const load = unstable_cache(
  async (slug: string): Promise<Restaurant | null> => {
    const row = await db.query.restaurants.findFirst({
      where: eq(restaurants.slug, slug),
    });
    return row ?? null;
  },
  ['restaurant'],
  { tags: [TAGS.restaurant], revalidate: 300 },
);

/**
 * Cached by id, for the admin side, where the tenant comes from the signed
 * session cookie rather than from a host name.
 */
const loadById = unstable_cache(
  async (id: string): Promise<Restaurant | null> => {
    const row = await db.query.restaurants.findFirst({
      where: eq(restaurants.id, id),
    });
    return row ?? null;
  },
  ['restaurant-by-id'],
  { tags: [TAGS.restaurant], revalidate: 300 },
);

export const getRestaurantBySlug = (slug: string) => load(slug);
export const getRestaurantById = (id: string) => loadById(id);

/* ------------------------------ guest side ------------------------------- */

/**
 * The restaurant the current request is for, on the guest side.
 *
 * Resolved from the hostname (see lib/data/tenant.ts), which is what makes one
 * deployment serve many restaurants. The import is deliberately lazy: this
 * module is also loaded by scripts and at build time, where there is no
 * request and `headers()` would throw.
 *
 * Returns null both for a hostname nobody holds and for an empty database.
 * Callers that must tell those apart use `requireRestaurant()`.
 */
export async function getRestaurant(): Promise<Restaurant | null> {
  const { currentTenant } = await import('./tenant');
  const outcome = await currentTenant();
  return outcome.kind === 'found' ? outcome.restaurant : null;
}

/**
 * The guest-side restaurant, or the right kind of failure.
 *
 * An unclaimed hostname renders the 404 page: a DNS record or an old QR code
 * pointing at a restaurant that is not here is not an error on our side, and
 * answering with a setup message - or worse, the fallback restaurant's menu -
 * would both be wrong. An empty database still throws, because that one really
 * is a setup problem and the error page explains how to fix it.
 */
export async function requireRestaurant(): Promise<Restaurant> {
  const { currentTenant } = await import('./tenant');
  const outcome = await currentTenant();

  if (outcome.kind === 'found') return outcome.restaurant;
  if (outcome.kind === 'unseeded') throw setupError(outcome.slug);

  // Statically imported, so TypeScript can see that this never returns.
  notFound();
}

const setupError = (slug: string) =>
  new Error(
    `No restaurant found for RESTAURANT_SLUG="${slug}". ` +
      'Run `npm run db:push && npm run db:seed`.',
  );

/* ------------------------------ admin side ------------------------------- */

/**
 * The restaurant named by an admin session. A session whose restaurant has
 * been deleted or deactivated since sign-in lands here, and is treated as a
 * signed-out session rather than a crash.
 */
export async function requireRestaurantById(id: string): Promise<Restaurant> {
  const r = await getRestaurantById(id);
  if (!r || !r.isActive) throw new RestaurantGone(id);
  return r;
}

export class RestaurantGone extends Error {
  constructor(id: string) {
    super(`Restaurant ${id} is no longer available.`);
  }
}

/* --------------------------------- games --------------------------------- */

export const gamesConfig = (r: Restaurant): GamesConfig => ({
  ...DEFAULT_GAMES_CONFIG,
  ...(r.gamesConfig ?? {}),
  spin: { ...DEFAULT_GAMES_CONFIG.spin, ...(r.gamesConfig?.spin ?? {}) },
});
