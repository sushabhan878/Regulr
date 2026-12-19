import { liveCheckout } from '@/lib/billing/kotak';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { availability, gateway } from '@/lib/billing/invoices';
import { Icon } from '@/components/ui/icon';
import { BillingButtons, PendingPaymentRefresh } from './billing-buttons';

export async function BillingCard({ restaurant }: { restaurant: string }) {
  const { rows } = await db.execute(sql`
    SELECT plan, status, amount_paise, created_at, valid_until, payment_id
    FROM regulr_invoices WHERE restaurant_id = ${restaurant}
    AND NOT (status = 'PENDING' AND payment_id IS NULL AND created_at <= now() - interval '15 minutes')
    ORDER BY created_at DESC LIMIT 10
  `);
  const [active] = (
    await db.execute(sql`
      SELECT id, plan, valid_until FROM regulr_invoices WHERE restaurant_id = ${restaurant}
      AND status IN ('RECONCILED','VERIFIED') AND (plan = 'lifetime' OR valid_until > now())
      ORDER BY valid_until DESC NULLS FIRST LIMIT 1
    `)
  ).rows;

  const latest = rows[0];
  const waiting = ['OBSERVED_SUCCESS', 'MANUAL_REVIEW'].includes(String(latest?.status));
  const date = (value: unknown) =>
    new Date(String(value)).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

  const statusLabel =
    active?.plan === 'lifetime'
      ? 'Lifetime access'
      : active
        ? `Monthly · until ${date(active.valid_until)}`
        : 'No active paid plan';

  return (
    <section id="billing" className="card p-5 sm:p-6 xl:col-span-2">
      {waiting && <PendingPaymentRefresh />}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Icon name="wallet" size={18} />
          </span>
          <div>
            <h2 className="text-[14px] font-bold uppercase tracking-[0.06em] text-fg">
              Regulr payments
            </h2>
            <p className="mt-0.5 text-[14px] text-muted">{statusLabel}</p>
          </div>
        </div>
        <span
          className={
            active
              ? 'inline-flex items-center rounded-pill bg-success/15 px-3 py-1 text-[12px] font-semibold text-success'
              : waiting
                ? 'inline-flex items-center rounded-pill bg-warning/15 px-3 py-1 text-[12px] font-semibold text-warning'
                : 'inline-flex items-center rounded-pill border border-border bg-surface-2 px-3 py-1 text-[12px] font-medium text-muted'
          }
        >
          {active ? (active.plan === 'lifetime' ? 'Lifetime' : 'Active') : waiting ? 'Confirming' : 'Free / unpaid'}
        </span>
      </div>

      {waiting ? (
        <div className="mt-5 flex items-center gap-2.5 rounded-control border border-warning/30 bg-warning/10 px-4 py-3 text-[14px] text-warning">
          <Icon name="clock" size={16} className="shrink-0" />
          <p>Awaiting bank confirmation. Please don&apos;t pay again.</p>
        </div>
      ) : (
        active?.plan !== 'lifetime' &&
        (liveCheckout() || gateway() ? (
          <>
            <p className="mt-4 text-[14px] leading-relaxed text-muted">
              Pay by UPI. Monthly plans renew manually. If you already paid, wait for bank confirmation.
            </p>
            <BillingButtons
              key={String(active?.id)}
              lifetime={await availability()}
              pending={latest?.status === 'PENDING' ? String(latest.plan) : null}
            />
          </>
        ) : (
          <p className="mt-4 text-[14px] text-muted">
            Online payments are currently unavailable.
          </p>
        ))
      )}

      {rows.length > 0 && (
        <details className="group mt-5 border-t border-border/70 pt-4 text-[14px]">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-muted transition hover:text-fg">
            <Icon
              name="chevron-right"
              size={14}
              className="transition-transform group-open:rotate-90"
            />
            Recent payments ({rows.length})
          </summary>
          <div className="mt-3 divide-y divide-border/60 rounded-control border border-border/70 bg-surface-2/60">
            {rows.map((r, i) => (
              <div
                key={i}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13.5px]"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="font-medium text-fg">{date(r.created_at)}</span>
                  <span className="capitalize text-muted">{String(r.plan)}</span>
                  <span className="font-semibold tabular-nums text-fg">
                    ₹{(Number(r.amount_paise) / 100).toLocaleString('en-IN')}
                  </span>
                  {r.payment_id ? (
                    <span className="break-all font-mono text-[12px] text-muted">
                      {String(r.payment_id)}
                    </span>
                  ) : null}
                </div>
                <span className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-medium uppercase tracking-wide text-muted">
                  {String(r.status).replaceAll('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
