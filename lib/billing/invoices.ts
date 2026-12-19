import { sql } from 'drizzle-orm';
import { db } from '@/db';

export const prices = { monthly: 149900, lifetime: 1999900 };

export function gateway() {
  const api = process.env.YOUPI_API_ORIGIN;
  const portal = process.env.YOUPI_CHECKOUT_ORIGIN;
  const merchant = process.env.YOUPI_MERCHANT_ID;
  const key = process.env.YOUPI_API_KEY;
  if (!api || !portal || !merchant || !key || !process.env.YOUPI_WEBHOOK_SECRET) return;
  for (const origin of [api, portal]) {
    if (!URL.canParse(origin)) return;
    const url = new URL(origin);
    if (url.origin !== origin || url.protocol !== 'https:') return;
  }
  return { api, portal, merchant, key };
}

export async function availability(database = db) {
  const [row] = (await database.execute(sql`
    SELECT count(*) FILTER (WHERE payment_id IS NOT NULL OR created_at > now() - interval '15 minutes' OR status <> 'PENDING')::int AS reserved,
      count(*) FILTER (WHERE status IN ('RECONCILED','VERIFIED'))::int AS paid
    FROM regulr_invoices WHERE plan = 'lifetime' AND status NOT IN ('FAILED','EXPIRED','CANCELLED')
  `)).rows;
  return Number(row.paid) >= 50 ? 'Sold out' : Number(row.reserved) >= 50 ? 'All places reserved' : null;
}

export async function reserve(restaurant: string, merchant: string, plan: keyof typeof prices, database = db) {
  return database.transaction(async tx => {
    await tx.execute(sql`SELECT id FROM restaurants WHERE id = ${restaurant} FOR UPDATE`);
    // A failed create request never exposed a checkout URL. Only reclaim these
    // unbound reservations. Bound sessions need a signed terminal outcome.
    await tx.execute(sql`
      UPDATE regulr_invoices SET status = 'EXPIRED'
      WHERE status = 'PENDING' AND payment_id IS NULL AND created_at <= now() - interval '15 minutes'
    `);
    const [existing] = (await tx.execute(sql`
      SELECT * FROM regulr_invoices WHERE restaurant_id = ${restaurant}
      AND (status IN ('PENDING','OBSERVED_SUCCESS','MANUAL_REVIEW')
        OR (plan = 'lifetime' AND status IN ('RECONCILED','VERIFIED')))
      ORDER BY paid_at NULLS LAST LIMIT 1
    `)).rows;
    if (existing) {
      if (existing.status === 'PENDING' && existing.plan === plan && existing.merchant_id === merchant) return existing;
      return;
    }
    const slot = await lifetimeSlot(tx,plan);
    if (slot === undefined) return;
    const [created] = (await tx.execute(sql`
      INSERT INTO regulr_invoices (restaurant_id,merchant_id,plan,amount_paise,lifetime_slot)
      VALUES (${restaurant},${merchant},${plan},${prices[plan]},${slot}) RETURNING *
    `)).rows;
    return created;
  });
}

export async function lifetimeSlot(tx: Pick<typeof db,'execute'>,plan:keyof typeof prices) {
  let slot = null;
  if (plan === 'lifetime') {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(1999900)`);
    const [free] = (await tx.execute(sql`
      SELECT n FROM generate_series(1,50) AS n WHERE NOT EXISTS (
        SELECT 1 FROM regulr_invoices WHERE lifetime_slot = n
        AND status NOT IN ('FAILED','EXPIRED','CANCELLED')
      ) ORDER BY n LIMIT 1
    `)).rows;
    if (!free) return;
    slot = free.n;
  }
  return slot;
}
