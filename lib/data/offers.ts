import { unstable_cache } from 'next/cache';
import { and, asc, count, eq, gte, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  gamePlays,
  menuItems,
  offerRedemptions,
  offers,
  type Customer,
  type Offer,
} from '@/db/schema';
import { TAGS } from '@/lib/cache';
import { checkEligibility, type Ineligible } from '@/lib/offers';

/**
 * How many times one customer has already redeemed each of several offers.
 *
 * One grouped query rather than one per offer. The Offers tab decorates every
 * active offer with the guest's redemption count, and doing that one offer at
 * a time meant a round trip each: twenty offers, twenty queries, every time
 * the tab was opened. `Promise.all` hid the latency but not the cost, and on a
 * serverless Postgres it also opened twenty connections at once.
 *
 * Offers with no redemptions are simply absent from the result, so callers
 * should read it with `?? 0`.
 */
export async function redemptionCounts(
  offerIds: string[],
  customerId: string,
): Promise<Map<string, number>> {
  if (offerIds.length === 0) return new Map();
  const rows = await db
    .select({ offerId: offerRedemptions.offerId, n: count() })
    .from(offerRedemptions)
    .where(
      and(
        eq(offerRedemptions.customerId, customerId),
        inArray(offerRedemptions.offerId, offerIds),
      ),
    )
    .groupBy(offerRedemptions.offerId);
  return new Map(rows.map((r) => [r.offerId, Number(r.n)]));
}

/** How many times one customer has already redeemed one offer. */
export async function redemptionCount(offerId: string, customerId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(offerRedemptions)
    .where(
      and(
        eq(offerRedemptions.offerId, offerId),
        eq(offerRedemptions.customerId, customerId),
      ),
    );
  return Number(row?.n ?? 0);
}

/**
 * Active, non-prize offers.
 *
 * Deliberately NOT wrapped in `unstable_cache`: these rows carry real `Date`
 * columns (`startsAt`, `endsAt`) that callers use as Dates, and Next serialises
 * anything it puts in the data cache. One indexed query per Offers-tab view is
 * cheaper than the class of bug where a cached Date comes back as a string.
 */
export const getActiveOffers = (restaurantId: string): Promise<Offer[]> =>
  db
    .select()
    .from(offers)
    .where(
      and(
        eq(offers.restaurantId, restaurantId),
        eq(offers.isActive, true),
        eq(offers.isPrize, false),
      ),
    );

export type OfferForGuest = Offer & {
  eligible: boolean;
  reason?: Ineligible;
  personal: boolean;
  freeItemName?: string | null;
};

/**
 * The Offers tab: public offers first, then the guest's personal ones
 * (won wheel prizes / birthday / returning / win-back) marked so the UI can
 * highlight them.
 *
 * Non-prize wheel spins (`offerId = null`, e.g. "Better luck next time") are
 * never included here. Won wheel prizes appear only for the guest/device that
 * actually won them within the last 7 days, and only while unused.
 */
export async function getOffersForGuest(
  restaurantId: string,
  customer: Customer | null,
  deviceId: string | null = null,
): Promise<OfferForGuest[]> {
  const publicOffers = await getActiveOffers(restaurantId);

  // Include active wheel prize offers won by this guest or device (last 7 days).
  let wonOffers: Offer[] = [];
  const winCountByOffer = new Map<string, number>();
  const owner = customer
    ? deviceId
      ? or(eq(gamePlays.customerId, customer.id), eq(gamePlays.deviceId, deviceId))
      : eq(gamePlays.customerId, customer.id)
    : deviceId
      ? eq(gamePlays.deviceId, deviceId)
      : null;

  if (owner) {
    const winRows = await db
      .select({ offerId: gamePlays.offerId, n: count() })
      .from(gamePlays)
      .where(
        and(
          eq(gamePlays.restaurantId, restaurantId),
          sql`${gamePlays.offerId} IS NOT NULL`,
          gte(gamePlays.createdAt, new Date(Date.now() - 7 * 864e5)),
          owner,
        ),
      )
      .groupBy(gamePlays.offerId);

    const wonIds: string[] = [];
    for (const r of winRows) {
      if (r.offerId) {
        wonIds.push(r.offerId);
        winCountByOffer.set(r.offerId, Number(r.n));
      }
    }

    if (wonIds.length > 0) {
      wonOffers = await db
        .select()
        .from(offers)
        .where(
          and(
            eq(offers.restaurantId, restaurantId),
            eq(offers.isActive, true),
            eq(offers.isPrize, true),
            inArray(offers.id, wonIds),
          ),
        );
    }
  }

  const all = [...publicOffers, ...wonOffers];

  const freeItemIds = all.map((o) => o.freeItemId).filter(Boolean) as string[];
  const freeItems = freeItemIds.length
    ? await db
        .select({ id: menuItems.id, name: menuItems.name })
        .from(menuItems)
        .where(
          and(
            eq(menuItems.restaurantId, restaurantId),
            inArray(menuItems.id, freeItemIds),
          ),
        )
    : [];
  const nameOf = new Map(freeItems.map((i) => [i.id, i.name]));

  const redemptions = customer
    ? await redemptionCounts(
        all.map((o) => o.id),
        customer.id,
      )
    : new Map<string, number>();

  const decorated = all
    .filter((o) => {
      // Hide a won wheel prize once the guest has redeemed all their wins.
      if (!o.isPrize) return true;
      const used = redemptions.get(o.id) ?? 0;
      const wins = winCountByOffer.get(o.id) ?? 0;
      return wins > used;
    })
    .map<OfferForGuest>((o) => {
      const result = checkEligibility({
        offer: o,
        customer,
        redemptions: redemptions.get(o.id) ?? 0,
      });
      return {
        ...o,
        eligible: result.eligible,
        reason: result.eligible ? undefined : result.reason,
        personal: o.isPrize || o.audience !== 'all',
        freeItemName: o.freeItemId ? nameOf.get(o.freeItemId) ?? null : null,
      };
    });

  // Eligible first, personal before public, then biggest minimum last.
  return decorated.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (a.personal !== b.personal) return a.personal ? -1 : 1;
    return a.minOrder - b.minOrder;
  });
}

/** Resolve an offer the guest asked for, by id or by coupon code. */
export async function findOffer(
  restaurantId: string,
  { offerId, code }: { offerId?: string | null; code?: string | null },
): Promise<Offer | null> {
  if (offerId) {
    const row = await db.query.offers.findFirst({
      where: and(eq(offers.restaurantId, restaurantId), eq(offers.id, offerId)),
    });
    if (row) return row;
  }
  if (code) {
    const row = await db.query.offers.findFirst({
      where: and(
        eq(offers.restaurantId, restaurantId),
        eq(offers.code, code.trim().toUpperCase()),
      ),
    });
    if (row) return row;
  }
  return null;
}

/* ------------------------------ spin prizes ------------------------------ */

/**
 * A spin prize is only usable by the guest who actually won it. Codes like
 * SPIN10 are short, so possession of the code is not proof - a recorded win in
 * the last 7 days is.
 */
export async function prizeWinCount(
  restaurantId: string,
  offerId: string,
  customerId: string | null,
  deviceId: string | null,
): Promise<number> {
  const owner = customerId
    ? deviceId
      ? or(eq(gamePlays.customerId, customerId), eq(gamePlays.deviceId, deviceId))
      : eq(gamePlays.customerId, customerId)
    : deviceId
      ? eq(gamePlays.deviceId, deviceId)
      : null;

  if (!owner) return 0;

  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(gamePlays)
    .where(
      and(
        eq(gamePlays.restaurantId, restaurantId),
        eq(gamePlays.offerId, offerId),
        gte(gamePlays.createdAt, new Date(Date.now() - 7 * 864e5)),
        owner,
      ),
    );
  return Number(rows[0]?.n ?? 0);
}

/**
 * The offers the spin wheel may give away, for the dashboard's Games screen.
 * Plain strings only, so the cache entry survives serialisation; cached under
 * the offers tag, which every offer write already invalidates.
 */
export const getPrizeOffers = unstable_cache(
  async (restaurantId: string): Promise<{ id: string; title: string; code: string | null }[]> =>
    db
      .select({ id: offers.id, title: offers.title, code: offers.code })
      .from(offers)
      .where(and(eq(offers.restaurantId, restaurantId), eq(offers.isPrize, true)))
      .orderBy(asc(offers.title)),
  ['prize-offers'],
  { tags: [TAGS.offers], revalidate: 300 },
);
