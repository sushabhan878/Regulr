import { db } from '@/db';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { hash } from '@/lib/billing/kotak';
import { handler, parseBody, ok, fail } from '@/lib/api';

export const POST = handler(async (req: Request) => {
  const { data, response } = await parseBody(req, z.object({ token: z.string().uuid() }));
  if (response) return response;

  const cancelled = (
    await db.execute(sql`
      UPDATE regulr_invoices i
      SET status = 'CANCELLED'
      FROM regulr_onboarding o
      WHERE i.onboarding_id = o.id
        AND o.access_hash = ${hash(data.token)}
        AND i.status = 'PENDING'
        AND i.payment_id IS NULL
      RETURNING i.id, i.status
    `)
  ).rows[0];

  if (cancelled) {
    return ok({ status: 'CANCELLED' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  // Already paid, already cancelled, or missing — return the current status so
  // the client never hides a payment that has already gone through.
  const [row] = (
    await db.execute(sql`
      SELECT i.status, o.mailed_at
      FROM regulr_onboarding o
      JOIN regulr_invoices i ON i.onboarding_id = o.id
      WHERE o.access_hash = ${hash(data.token)}
    `)
  ).rows;

  if (!row) return fail(404, 'missing', 'Checkout unavailable.');
  const status = row.mailed_at ? 'created' : String(row.status);
  return ok({ status }, { headers: { 'Cache-Control': 'no-store' } });
});
