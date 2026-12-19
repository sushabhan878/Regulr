import {liveCheckout} from '@/lib/billing/kotak';
import {reserveAutomatic} from '@/lib/billing/automatic';
import {checkout} from '@/lib/billing/checkout';
import { platformDomain } from '@/lib/hostnames';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { adminContext } from '@/lib/auth';
import { fail, handler, ok, parseBody } from '@/lib/api';
import { gateway, reserve } from '@/lib/billing/invoices';

export const POST = handler(async (req: Request) => {
  const auth = await adminContext({ write: true });
  if (!auth.ok) return auth.response;
  if (auth.session.role !== 'owner' || auth.session.platform ||
      !req.headers.get('content-type')?.startsWith('application/json') ||
      req.headers.get('origin') !== new URL(req.url).origin) {
    return fail(403, 'forbidden', 'Only the restaurant owner can pay.');
  }
  const config = gateway();
  const direct=liveCheckout();
  if (!config && !direct) return fail(503, 'unavailable', 'Payments are unavailable.');
  const { data, response } = await parseBody(req, z.object({ plan: z.enum(['monthly','lifetime']) }));
  if (response) return response;
  if (direct) {
    const result=await reserveAutomatic({restaurant:auth.restaurant.id},data.plan);
    if(!result.invoice) return fail(409,'unavailable',result.error);
    return checkout(result.invoice,direct);
  }
  if (!config) return fail(503,'unavailable','Payments are unavailable.');
  const invoice = await reserve(auth.restaurant.id, config.merchant, data.plan);
  if (!invoice) return fail(409, 'unavailable', 'This plan is unavailable. Refresh to see your billing status.');
  const url = (id: string) => config.portal + '/checkout/' + id;
  if (invoice.payment_id) return ok({ checkoutUrl: url(String(invoice.payment_id)) });
  const id = String(invoice.id);
  const unavailable = () => fail(502, 'gateway', 'Could not open YouPI. Retry this plan to resume.');
  try {
    const result = await fetch(config.api + '/api/v1/payments', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: {
        'Content-Type': 'application/json', 'Idempotency-Key': id,
        'X-Merchant-Id': config.merchant, 'X-Merchant-Key': config.key,
      },
      body: JSON.stringify({
        orderId: id, amount: (Number(invoice.amount_paise) / 100).toFixed(2), currency: 'INR',
        returnUrl: new URL('/api/billing/return?invoice=' + id, platformDomain() ? 'https://' + platformDomain() : req.url).href,
        metadata: { regulrMerchant: config.merchant },
      }),
    });
    if (!result.ok) return unavailable();
    const p = await result.json();
    if (!z.string().uuid().safeParse(p.paymentId).success || p.orderId !== id ||
        Number(p.amountPaise) !== invoice.amount_paise || p.currency !== 'INR' ||
        p.checkoutUrl !== url(p.paymentId)) return unavailable();
    const saved = await db.execute(sql`
      UPDATE regulr_invoices SET payment_id = ${p.paymentId}
      WHERE id = ${id} AND status = 'PENDING' AND (payment_id IS NULL OR payment_id = ${p.paymentId})
      RETURNING id
    `);
    if (!saved.rows.length) return unavailable();
    return ok({ checkoutUrl: p.checkoutUrl });
  } catch { return unavailable(); }
});
