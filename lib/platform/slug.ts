/** Whether an address is free: the rules, then the database. */
import { eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { slugProblem } from './slug-rules';

export { SLUG_MAX, SLUG_MIN, slugProblem, suggestSlug } from './slug-rules';

export type SlugCheck =
  | { available: true; slug: string }
  | { available: false; slug: string; reason: string };

/** Shape and availability together: what the live check in a form calls. */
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
