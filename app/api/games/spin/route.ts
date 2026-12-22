import { cookies } from 'next/headers';
import { and, desc, eq, gte, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import { gamePlays, offers, type Offer } from '@/db/schema';
import { handler, notFound, ok, tooMany } from '@/lib/api';
import { getGuest } from '@/lib/data/guest';
import { prizeWinCount, redemptionCount } from '@/lib/data/offers';
import { checkEligibility } from '@/lib/offers';
import { rateLimit } from '@/lib/rate-limit';
import { gamesConfig, getRestaurant } from '@/lib/data/restaurant';
import { DEVICE_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Include spins made before verification without inheriting a different account's spin. */
async function recentSpin(
  restaurantId: string, customerId: string | null, deviceId: string | null, hours: number,
) {
  if (!customerId && !deviceId) return null;
  return db.query.gamePlays.findFirst({
    where: and(
      eq(gamePlays.restaurantId, restaurantId),
      eq(gamePlays.game, 'spin'),
      gte(gamePlays.createdAt, new Date(Date.now() - hours * 3600_000)),
      or(
        customerId ? eq(gamePlays.customerId, customerId) : undefined,
        deviceId ? and(isNull(gamePlays.customerId), eq(gamePlays.deviceId, deviceId)) : undefined,
      ),
    ),
    orderBy: desc(gamePlays.createdAt),
  });
}

/** Weighted pick. Weight 0 means "never". */
function pick<T extends { weight: number }>(prizes: T[]): T | null {
  const pool = prizes.filter((p) => p.weight > 0);
  if (!pool.length) return null;
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let roll = Math.random() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll <= 0) return p;
  }
  return pool[pool.length - 1];
}

function serializePrizeOffer(row: Offer, currency: string) {
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    type: row.type,
    value: row.value,
    minOrder: row.minOrder,
    endsAt: row.endsAt ? new Date(row.endsAt).toISOString() : null,
    perCustomerLimit: row.perCustomerLimit,
    currency,
  };
}

/**
 * Only return an offer when it actually passes all non-subtotal terms and
 * conditions (active, date window, usage limit, per-customer limit, audience).
 * `minOrder` is checked when the guest places an order, and returned as part
 * of the prize terms so they can see it upfront.
 */
async function eligiblePrizeOffer(
  row: Offer | undefined,
  guest: Awaited<ReturnType<typeof getGuest>>,
) {
  if (!row) return null;
  const redemptions = guest ? await redemptionCount(row.id, guest.id) : 0;
  const check = checkEligibility({
    offer: row,
    customer: guest,
    redemptions,
  });
  return check.eligible ? row : null;
}

export const POST = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const config = gamesConfig(r);
  if (!config.spin.enabled || config.spin.prizes.length < 2) {
    return notFound('The wheel is not running right now.');
  }

  const jar = await cookies();
  const deviceId = jar.get(DEVICE_COOKIE)?.value ?? null;
  const guest = await getGuest(r.id);

  if (!deviceId && !guest) {
    return notFound('We could not identify this device.');
  }

  /* ----------------------------- cooldown ------------------------------- */

  const last = await recentSpin(r.id, guest?.id ?? null, deviceId, config.spin.cooldownHours);
  if (last) {
    const readyAt = new Date(
      last.createdAt.getTime() + config.spin.cooldownHours * 3600 * 1000,
    );
    const secs = Math.max(1, Math.round((readyAt.getTime() - Date.now()) / 1000));
    const hours = Math.ceil(secs / 3600);
    return tooMany(
      `One spin every ${config.spin.cooldownHours} hours. Come back in ${hours} hour${hours === 1 ? '' : 's'}.`,
      secs,
    );
  }

  // Atomic cooldown check so rapid double-taps cannot win two prizes.
  const slot = await rateLimit(
    `spin:${r.id}:${guest?.id ?? deviceId}`,
    1,
    config.spin.cooldownHours * 3600,
  );
  if (!slot.ok) {
    const hours = Math.ceil(slot.retryAfterSeconds / 3600);
    return tooMany(
      `One spin every ${config.spin.cooldownHours} hours. Come back in ${hours} hour${hours === 1 ? '' : 's'}.`,
      slot.retryAfterSeconds,
    );
  }

  /* ------------------------------- spin --------------------------------- */

  const prizes = config.spin.prizes;
  // Filter out prizes whose linked offer is inactive, expired, not started,
  // over its usage limit, or ineligible for this guest so we never promise a
  // discount that checkout will reject.
  const eligiblePrizes: typeof prizes = [];
  const validOffers = new Map<string, Offer>();

  for (const p of prizes) {
    if (p.weight <= 0) continue;
    if (!p.offerId) {
      eligiblePrizes.push(p);
      continue;
    }
    const row = await db.query.offers.findFirst({
      where: and(eq(offers.restaurantId, r.id), eq(offers.id, p.offerId)),
    });
    const okOffer = await eligiblePrizeOffer(row, guest);
    if (okOffer) {
      validOffers.set(okOffer.id, okOffer);
      eligiblePrizes.push(p);
    }
  }

  const winner =
    pick(eligiblePrizes) ??
    pick(prizes.filter((p) => !p.offerId)) ??
    prizes[0];
  const index = Math.max(0, prizes.indexOf(winner));

  const winningOfferRow = winner?.offerId ? validOffers.get(winner.offerId) ?? null : null;
  const prizeOffer = winningOfferRow
    ? serializePrizeOffer(winningOfferRow, r.currency)
    : null;

  await db.insert(gamePlays).values({
    restaurantId: r.id,
    game: 'spin',
    customerId: guest?.id ?? null,
    deviceId,
    prizeLabel: winningOfferRow ? winner.label : winner?.offerId ? 'Better luck next time' : winner?.label ?? null,
    offerId: winningOfferRow ? winningOfferRow.id : null,
  });

  return ok({
    /** Index of the winning segment, so the wheel can stop on it. */
    index,
    label: winningOfferRow
      ? winner.label
      : winner?.offerId
        ? 'Better luck next time'
        : (winner?.label ?? 'Better luck next time'),
    offer: prizeOffer,
    nextSpinHours: config.spin.cooldownHours,
  });
});

/** Whether this device may spin right now (drives the button state). */
export const GET = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const config = gamesConfig(r);
  const jar = await cookies();
  const deviceId = jar.get(DEVICE_COOKIE)?.value ?? null;
  const guest = await getGuest(r.id);

  if (!config.spin.enabled || config.spin.prizes.length < 2) {
    return ok({ enabled: false, canSpin: false, prizes: [] });
  }

  const last = await recentSpin(r.id, guest?.id ?? null, deviceId, config.spin.cooldownHours);
  let lastPrize: ReturnType<typeof serializePrizeOffer> | null = null;
  if (last?.offerId) {
    const [row, wins, used] = await Promise.all([
      db.query.offers.findFirst({
        where: and(eq(offers.restaurantId, r.id), eq(offers.id, last.offerId)),
      }),
      prizeWinCount(r.id, last.offerId, guest?.id ?? null, deviceId),
      guest ? redemptionCount(last.offerId, guest.id) : 0,
    ]);
    if (row && wins > used && checkEligibility({ offer: row, customer: guest, redemptions: used }).eligible) {
      lastPrize = serializePrizeOffer(row, r.currency);
    }
  }

  return ok({
    enabled: true,
    canSpin: !last,
    cooldownHours: config.spin.cooldownHours,
    nextSpinAt: last
      ? new Date(
          last.createdAt.getTime() + config.spin.cooldownHours * 3600 * 1000,
        ).toISOString()
      : null,
    lastOfferId: last?.offerId ?? null,
    lastPrize,
    prizes: config.spin.prizes.map((p) => ({ label: p.label })),
  });
});
