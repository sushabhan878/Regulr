/** Whether an address is free, and picking one for a signup request. */
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants, signups } from '@/db/schema';
import { SLUG_MAX, fitSlug, slugProblem, suggestSlug } from './slug-rules';

export { SLUG_MAX, SLUG_MIN, slugProblem, suggestSlug } from './slug-rules';

export type SlugCheck =
  | { available: true; slug: string }
  | { available: false; slug: string; reason: string };

/** Shape and availability together: what the console's create form checks. */
export async function checkSlug(raw: string): Promise<SlugCheck> {
  const slug = raw.trim().toLowerCase();
  const problem = slugProblem(slug);
  if (problem) return { available: false, slug, reason: problem };

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(restaurants)
    .where(eq(restaurants.slug, slug));
  if ((row?.n ?? 0) > 0) {
    return { available: false, slug, reason: 'That address is taken. Try another.' };
  }
  return { available: true, slug };
}

/** The candidates for a name, best first. Pure, so it can be tested alone. */
export function slugCandidates(name: string, city?: string | null): string[] {
  const base = suggestSlug(name);
  const withSuffix = (suffix: string) => {
    const head = fitSlug(base, SLUG_MAX - suffix.length - 1);
    return head ? `${head}-${suffix}` : '';
  };

  const list = [base];
  const town = suggestSlug(city ?? '');
  if (town && town !== base) list.push(withSuffix(town));
  for (let n = 2; n <= 9; n++) list.push(withSuffix(String(n)));
  return [...new Set(list)].filter((s) => s && !slugProblem(s));
}

/**
 * Pick the address for a signup request. Restaurants do not choose it: it is
 * made from the name, then name and city, then name and a number, skipping
 * any address a restaurant or another waiting request already has. A name
 * with no Latin letters (written only in Bengali, say) gets a random one. The
 * console can still change it before the restaurant is created.
 */
export async function assignSlug(name: string, city?: string | null): Promise<string> {
  const candidates = slugCandidates(name, city);
  if (candidates.length) {
    const [usedByRestaurants, usedByRequests] = await Promise.all([
      db.select({ slug: restaurants.slug }).from(restaurants).where(inArray(restaurants.slug, candidates)),
      db
        .select({ slug: signups.slug })
        .from(signups)
        .where(and(inArray(signups.slug, candidates), inArray(signups.status, ['new', 'contacted']))),
    ]);
    const used = new Set([...usedByRestaurants, ...usedByRequests].map((r) => r.slug));
    const free = candidates.find((s) => !used.has(s));
    if (free) return free;
  }
  return `restaurant-${crypto.randomUUID().replace(/-/g, '').slice(0, 6)}`;
}
