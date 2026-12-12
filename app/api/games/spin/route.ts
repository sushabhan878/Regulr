import { cookies } from 'next/headers';
import { and, desc, eq, gte } from 'drizzle-orm';
import { db } from '@/db';
import { gamePlays, offers } from '@/db/schema';
import { handler, notFound, ok, tooMany } from '@/lib/api';
import { getGuest } from '@/lib/data/guest';
import { rateLimit } from '@/lib/rate-limit';
import { gamesConfig, getRestaurant } from '@/lib/data/restaurant';
import { DEVICE_COOKIE } from '@/lib/session';

export const dynamic = 'force-dynamic';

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

  const since = new Date(Date.now() - config.spin.cooldownHours * 3600 * 1000);
  const last = await db.query.gamePlays.findFirst({
    where: and(
      eq(gamePlays.restaurantId, r.id),
      eq(gamePlays.game, 'spin'),
      gte(gamePlays.createdAt, since),
      guest
        ? eq(gamePlays.customerId, guest.id)
        : eq(gamePlays.deviceId, deviceId!),
    ),
    orderBy: desc(gamePlays.createdAt),
  });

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

  // The check above reads the last play and then we write a new one, which
  // leaves room between the two: two taps a few milliseconds apart both found
  // nothing and both span, so one cooldown yielded two prizes. This is the
  // same question asked atomically - one upsert, decided inside Postgres - and
  // it is what actually holds the line. The friendlier message above survives
  // because it answers the ordinary case first.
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
  const winner = pick(prizes);
  const index = winner ? prizes.indexOf(winner) : 0;

  let prizeOffer: { id: string; title: string; code: string | null } | null = null;
  if (winner?.offerId) {
    const row = await db.query.offers.findFirst({
      where: and(eq(offers.restaurantId, r.id), eq(offers.id, winner.offerId)),
    });
    if (row?.isActive) {
      prizeOffer = { id: row.id, title: row.title, code: row.code };
    }
  }

  await db.insert(gamePlays).values({
    restaurantId: r.id,
    game: 'spin',
    customerId: guest?.id ?? null,
    deviceId,
    prizeLabel: winner?.label ?? null,
    offerId: prizeOffer ? winner!.offerId : null,
  });

  return ok({
    /** Index of the winning segment, so the wheel can stop on it. */
    index,
    label: winner?.label ?? 'Better luck next time',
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

  if (!config.spin.enabled) return ok({ enabled: false, canSpin: false, prizes: [] });

  const since = new Date(Date.now() - config.spin.cooldownHours * 3600 * 1000);
  const last =
    deviceId || guest
      ? await db.query.gamePlays.findFirst({
          where: and(
            eq(gamePlays.restaurantId, r.id),
            eq(gamePlays.game, 'spin'),
            gte(gamePlays.createdAt, since),
            guest
              ? eq(gamePlays.customerId, guest.id)
              : eq(gamePlays.deviceId, deviceId!),
          ),
          orderBy: desc(gamePlays.createdAt),
        })
      : null;

  return ok({
    enabled: true,
    canSpin: !last,
    cooldownHours: config.spin.cooldownHours,
    nextSpinAt: last
      ? new Date(
          last.createdAt.getTime() + config.spin.cooldownHours * 3600 * 1000,
        ).toISOString()
      : null,
    prizes: config.spin.prizes.map((p) => ({ label: p.label })),
  });
});
