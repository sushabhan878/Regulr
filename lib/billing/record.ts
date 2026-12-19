import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { transition, type verifyDelivery } from './youpi';

export async function recordDelivery(
  e: NonNullable<ReturnType<typeof verifyDelivery>>, merchant: string, database = db,
) {
  return database.transaction(async tx => {
    const [invoice] = (await tx.execute(sql`
      SELECT * FROM regulr_invoices WHERE id = ${e.orderId} AND merchant_id = ${merchant}
        AND payment_id = ${e.paymentId} AND amount_paise = ${e.amountPaise} FOR UPDATE
    `)).rows;
    if (!invoice) return 409;
    const inserted = await tx.execute(sql`
      INSERT INTO regulr_deliveries (id, invoice_id, event)
      VALUES (${e.deliveryId}, ${e.orderId}, ${e.event}) ON CONFLICT DO NOTHING RETURNING id
    `);
    if (!inserted.rows.length) return 204;
    const next = transition(String(invoice.status), e.event);
    if (next === invoice.status) return 204;
    if (next === 'RECONCILED') {
      await settle(tx, String(invoice.restaurant_id), e.orderId);
    } else {
      await tx.execute(sql`UPDATE regulr_invoices SET status = ${next} WHERE id = ${e.orderId}`);
    }
    return 204;
  });
}

export async function settle(tx: Pick<typeof db, 'execute'>, restaurant: string, invoiceId: string, status: 'VERIFIED'|'RECONCILED'='RECONCILED') {
  await tx.execute(sql`SELECT id FROM restaurants WHERE id = ${restaurant} FOR UPDATE`);
  await tx.execute(sql`
    UPDATE regulr_invoices SET status = ${status}, paid_at = now(),
      valid_until = CASE WHEN plan = 'monthly' THEN
        greatest(now(), (SELECT max(valid_until) FROM regulr_invoices
          WHERE restaurant_id = ${restaurant})) + interval '1 month' END
    WHERE id = ${invoiceId}
  `);
}
