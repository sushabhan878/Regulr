/**
 * Custom domains: the database half of host resolution.
 *
 * `lib/hostnames.ts` reads the platform's own addresses with no I/O. Anything
 * it calls `foreign` lands here, where a verified row may still claim it.
 */
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { db } from '@/db';
import { domains, restaurants, type Surface } from '@/db/schema';
import { TAGS } from '@/lib/cache';

export type ResolvedDomain = {
  restaurantId: string;
  slug: string;
  surface: Surface;
};

/**
 * Who answers for this hostname?
 *
 * Cached by hostname and tagged, so connecting or removing a domain takes
 * effect at once rather than after the window. Unverified rows are excluded in
 * SQL: an unverified row must never resolve, because anyone can type a
 * hostname they do not own into the form.
 */
const lookup = unstable_cache(
  async (hostname: string): Promise<ResolvedDomain | null> => {
    const [row] = await db
      .select({
        restaurantId: domains.restaurantId,
        slug: restaurants.slug,
        surface: domains.surface,
      })
      .from(domains)
      .innerJoin(restaurants, eq(restaurants.id, domains.restaurantId))
      .where(
        and(
          eq(domains.hostname, hostname),
          eq(restaurants.isActive, true),
          // Verified only. An unverified row must never resolve.
          isNotNull(domains.verifiedAt),
        ),
      )
      .limit(1);
    return row ?? null;
  },
  ['custom-domain'],
  { tags: [TAGS.domains], revalidate: 300 },
);

export const resolveCustomDomain = (hostname: string) =>
  hostname ? lookup(hostname) : Promise.resolve(null);

/* ------------------------------ management -------------------------------- */

export type DomainRow = {
  id: string;
  hostname: string;
  surface: Surface;
  verified: boolean;
  isPrimary: boolean;
  verificationToken: string;
  createdAt: Date;
};

export async function listDomains(restaurantId: string): Promise<DomainRow[]> {
  const rows = await db
    .select({
      id: domains.id,
      hostname: domains.hostname,
      surface: domains.surface,
      verifiedAt: domains.verifiedAt,
      isPrimary: domains.isPrimary,
      verificationToken: domains.verificationToken,
      createdAt: domains.createdAt,
    })
    .from(domains)
    .where(eq(domains.restaurantId, restaurantId))
    .orderBy(asc(domains.surface), asc(domains.createdAt));

  return rows.map((r) => ({
    id: r.id,
    hostname: r.hostname,
    surface: r.surface,
    verified: r.verifiedAt !== null,
    isPrimary: r.isPrimary,
    verificationToken: r.verificationToken,
    createdAt: r.createdAt,
  }));
}

/** The verified hostname to build links with, if the owner has one. */
export const primaryHost = unstable_cache(async function primaryHost(
  restaurantId: string,
  surface: Surface,
): Promise<string | null> {
  const rows = await db
    .select({ hostname: domains.hostname, isPrimary: domains.isPrimary })
    .from(domains)
    .where(
      and(
        eq(domains.restaurantId, restaurantId),
        eq(domains.surface, surface),
        isNotNull(domains.verifiedAt),
      ),
    )
    .orderBy(asc(domains.createdAt));

  if (rows.length === 0) return null;
  return (rows.find((r) => r.isPrimary) ?? rows[0]).hostname;
}, ['primary-domain'], { tags: [TAGS.domains], revalidate: 300 });

export async function addDomain(input: {
  restaurantId: string;
  hostname: string;
  surface: Surface;
}): Promise<{ ok: true; row: DomainRow } | { ok: false; reason: 'taken' }> {
  const token = randomBytes(16).toString('base64url');

  // A hostname can only ever answer for one restaurant, so the unique index is
  // the authority here rather than a prior SELECT: two owners claiming the
  // same name at the same moment cannot both win.
  try {
    const [row] = await db
      .insert(domains)
      .values({
        restaurantId: input.restaurantId,
        hostname: input.hostname,
        surface: input.surface,
        verificationToken: token,
      })
      .returning();

    revalidateTag(TAGS.domains);
    return {
      ok: true,
      row: {
        id: row.id,
        hostname: row.hostname,
        surface: row.surface,
        verified: false,
        isPrimary: row.isPrimary,
        verificationToken: row.verificationToken,
        createdAt: row.createdAt,
      },
    };
  } catch {
    return { ok: false, reason: 'taken' };
  }
}

export async function removeDomain(
  restaurantId: string,
  id: string,
): Promise<boolean> {
  const rows = await db
    .delete(domains)
    .where(and(eq(domains.id, id), eq(domains.restaurantId, restaurantId)))
    .returning({ id: domains.id });
  if (rows.length > 0) revalidateTag(TAGS.domains);
  return rows.length > 0;
}

export async function markVerified(restaurantId: string, id: string): Promise<void> {
  await db
    .update(domains)
    .set({ verifiedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(domains.id, id), eq(domains.restaurantId, restaurantId)));
  revalidateTag(TAGS.domains);
}

/** Exactly one primary per restaurant and surface. */
export async function setPrimary(
  restaurantId: string,
  id: string,
  surface: Surface,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(domains)
      .set({ isPrimary: false, updatedAt: new Date() })
      .where(
        and(eq(domains.restaurantId, restaurantId), eq(domains.surface, surface)),
      );
    await tx
      .update(domains)
      .set({ isPrimary: true, updatedAt: new Date() })
      .where(and(eq(domains.id, id), eq(domains.restaurantId, restaurantId)));
  });
  revalidateTag(TAGS.domains);
}

export async function findDomain(restaurantId: string, id: string) {
  return db.query.domains.findFirst({
    where: and(eq(domains.id, id), eq(domains.restaurantId, restaurantId)),
  });
}
