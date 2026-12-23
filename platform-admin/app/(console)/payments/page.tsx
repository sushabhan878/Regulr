import { PaymentControls } from '@/components/payment-controls';
import { PaymentRefresh } from '@/components/payment-refresh';
import { query } from '@/lib/db';
import { requireOperator } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Payments' };

export default async function Payments() {
  await requireOperator();
  const rows = await query<{
    name: string; plan: string; amount_paise: number; status: string;
    payment_id: string | null; id: string; created_at: string; valid_until: string | null;
  }>(`
    SELECT coalesce(r.name,o.details->>'restaurantName') AS name, i.plan, i.amount_paise, i.status, i.payment_id, i.id, i.created_at, i.valid_until
    FROM regulr_invoices i LEFT JOIN restaurants r ON r.id = i.restaurant_id LEFT JOIN regulr_onboarding o ON o.id=i.onboarding_id
    ORDER BY i.created_at DESC LIMIT 200
  `);
  const devices=await query<{id:string;ready:boolean}>("SELECT id,auto_on AND auto_seen>now()-interval '45 minutes' AS ready FROM regulr_observers WHERE paired_at IS NOT NULL AND revoked_at IS NULL");
  const claims=await query<{id:string;label:string}>(`
    SELECT i.id, r.name || ' · ' || i.plan || ' · ' || right(i.id::text,8) AS label
    FROM regulr_claims c JOIN regulr_invoices i ON i.id=c.invoice_id JOIN restaurants r ON r.id=i.restaurant_id
    WHERE c.approved_at IS NULL AND i.status='MANUAL_REVIEW' ORDER BY c.submitted_at`);
  const date = (s: string) => new Date(s).toLocaleDateString('en-IN', {timeZone:'Asia/Kolkata'});
  return <>
    <PaymentRefresh />
    <h1 className="console-title">Payments</h1>
    <p className="my-3 text-sm text-muted">Latest 200 attempts. Refreshes every 30 seconds. Automatic receiver {devices.some(d=>d.ready)?'online':'offline'}. Verified plans use SMS alerts. Reconciled plans have bank confirmation.</p>
    <PaymentControls devices={devices.map(d=>d.id)} claims={claims} />
    <div className="card overflow-hidden">
      <table className="payment-table w-full text-left text-sm">
        <thead className="bg-canvas text-xs uppercase tracking-wide text-muted"><tr>{['Restaurant','Created','Plan','Amount','Status','Payment or invoice ID'].map(label =>
          <th className="p-3" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id} className="border-t border-line">
          <td className="p-3 font-semibold">{row.name}</td>
          <td data-label="Created" className="p-3">{date(row.created_at)}</td>
          <td data-label="Plan" className="p-3 capitalize">{row.plan}{row.valid_until && ' until ' + date(row.valid_until)}</td>
          <td data-label="Amount" className="p-3 tabular-nums">₹{(row.amount_paise/100).toLocaleString('en-IN')}</td>
          <td data-label="Status" className="p-3">{row.status.replaceAll('_',' ')}</td>
          <td data-label="Payment or invoice ID" className="p-3 font-mono text-xs">{row.payment_id ?? row.id}</td>
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="p-4">No payments yet.</p>}
    </div>
  </>;
}
