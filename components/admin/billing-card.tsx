import {liveCheckout} from '@/lib/billing/kotak';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { availability, gateway } from '@/lib/billing/invoices';
import { BillingButtons, PendingPaymentRefresh } from './billing-buttons';

export async function BillingCard({ restaurant }: { restaurant: string }) {
  const { rows } = await db.execute(sql`
    SELECT plan, status, amount_paise, created_at, valid_until, payment_id
    FROM regulr_invoices WHERE restaurant_id = ${restaurant}
    AND NOT (status = 'PENDING' AND payment_id IS NULL AND created_at <= now() - interval '15 minutes')
    ORDER BY created_at DESC LIMIT 10
  `);
  const [active] = (await db.execute(sql`
    SELECT id, plan, valid_until FROM regulr_invoices WHERE restaurant_id = ${restaurant}
    AND status IN ('RECONCILED','VERIFIED') AND (plan = 'lifetime' OR valid_until > now())
    ORDER BY valid_until DESC NULLS FIRST LIMIT 1
  `)).rows;
  const latest = rows[0];
  const waiting = ['OBSERVED_SUCCESS','MANUAL_REVIEW'].includes(String(latest?.status));
  const date = (value: unknown) => new Date(String(value)).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
  return <section id="billing" className="rounded-2xl border bg-white p-6 xl:col-span-2">
    {waiting && <PendingPaymentRefresh />}
    <h2 className="text-lg font-bold">Regulr payments</h2>
    <p className="mt-1 text-sm">{active?.plan === 'lifetime' ? 'Lifetime access' :
      active ? 'Monthly access until ' + date(active.valid_until) : 'No active paid plan'}</p>
    {waiting ? <p className="mt-3">Awaiting bank confirmation. Please don’t pay again.</p> :
      active?.plan !== 'lifetime' && ((liveCheckout() || gateway()) ? <>
        <p className="mt-3 text-sm text-muted">Pay by UPI. Monthly plans renew manually. If you already paid, wait for bank confirmation.</p>

        <BillingButtons key={String(active?.id)} lifetime={await availability()} pending={latest?.status === 'PENDING' ? String(latest.plan) : null} />
      </> : <p className="mt-3 text-sm text-muted">Online payments are currently unavailable.</p>)}
    {rows.length > 0 && <details className="mt-4 text-sm"><summary>Recent payments</summary>
      {rows.map((r,i) => <p className="mt-2 break-words" key={i}>{date(r.created_at)} · {String(r.plan)} · ₹{Number(r.amount_paise)/100} · {String(r.status).replaceAll('_',' ')} {String(r.payment_id ?? '')}</p>)}
    </details>}
  </section>;
}
