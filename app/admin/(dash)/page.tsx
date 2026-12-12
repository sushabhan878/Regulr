import Link from 'next/link';
import { MiniBars, StatCard } from '@/components/admin/stat-card';
import { PageTitle } from '@/components/admin/page-title';
import { Icon } from '@/components/ui/icon';
import { getDashboardStats } from '@/lib/admin/stats';
import { formatMoney } from '@/lib/money';
import { smsIsConsoleOnly } from '@/lib/sms';
import { cloudinaryConfigured } from '@/lib/cloudinary';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function OverviewPage() {
  const { restaurant } = await adminPageContext();
  const stats = await getDashboardStats(restaurant.id);
  const openTotal = stats.open.new + stats.open.preparing + stats.open.ready;
  const money = (v: number) => formatMoney(v, restaurant.currency);

  return (
    <>
      <PageTitle
        title="Overview"
        subtitle={`${restaurant.name} · today at a glance`}
        action={
          <Link href="/admin/orders" className="btn-primary px-4 py-2.5 text-sm">
            <Icon name="list" size={16} /> Live orders
            {openTotal > 0 && (
              <span className="rounded-pill bg-black/20 px-1.5 text-[12px]">
                {openTotal}
              </span>
            )}
          </Link>
        }
      />

      <div className="space-y-5 p-4 sm:p-6">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Orders today"
            value={stats.today.orders}
            hint={`${stats.today.guests} guest${stats.today.guests === 1 ? '' : 's'}`}
            icon="list"
            tone="accent"
          />
          <StatCard
            label="Revenue today"
            value={money(stats.today.revenue)}
            hint="Collected at the counter"
            icon="wallet"
            tone="success"
          />
          <StatCard
            label="Open orders"
            value={openTotal}
            hint={`${stats.open.new} new · ${stats.open.preparing} cooking · ${stats.open.ready} ready`}
            icon="clock"
            tone={openTotal > 0 ? 'danger' : 'neutral'}
          />
          <StatCard
            label="Verified customers"
            value={stats.customers.total}
            hint={`${stats.customers.returning} have come back`}
            icon="users"
          />
        </section>

        <section className="grid gap-5 lg:grid-cols-3">
          <div className="card p-4 lg:col-span-2">
            <h2 className="mb-4 text-[14.5px] font-bold uppercase tracking-wide text-muted">
              Revenue, last 7 days
            </h2>
            <MiniBars
              data={stats.last7Days.map((d) => ({
                date: d.date,
                value: d.revenue,
              }))}
              format={(v) => money(v)}
            />
          </div>

          <div className="card p-4">
            <h2 className="mb-3 text-[14.5px] font-bold uppercase tracking-wide text-muted">
              Retention
            </h2>
            <dl className="space-y-3">
              <Line
                icon="cake"
                label="Birthdays this month"
                value={stats.customers.birthdaysThisMonth}
                href="/admin/customers?birthdayMonth=current"
              />
              <Line
                icon="tag"
                label="Offer redemptions this month"
                value={stats.offers.redemptionsThisMonth}
                href="/admin/offers"
              />
              <Line
                icon="gift"
                label="Discount given this month"
                value={money(stats.offers.discountGiven)}
                href="/admin/offers"
              />
              <Line
                icon="trending"
                label="Returning-customer share"
                value={
                  stats.customers.total > 0
                    ? `${Math.round(
                        (stats.customers.returning / stats.customers.total) * 100,
                      )}%`
                    : '—'
                }
              />
            </dl>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="card p-4">
            <h2 className="mb-3 text-[14.5px] font-bold uppercase tracking-wide text-muted">
              Top dishes, last 30 days
            </h2>
            {stats.topItems.length === 0 ? (
              <p className="py-6 text-center text-[14.5px] text-muted">
                No orders yet.
              </p>
            ) : (
              <ol className="space-y-2">
                {stats.topItems.map((item, i) => (
                  <li
                    key={`${item.name}-${i}`}
                    className="flex items-center gap-3 text-[15px]"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-pill bg-surface-2 text-[12px] font-bold text-muted">
                      {i + 1}
                    </span>
                    <span className="flex-1 truncate">{item.name}</span>
                    <span className="font-bold tabular-nums">{item.quantity}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card p-4">
            <h2 className="mb-3 text-[14.5px] font-bold uppercase tracking-wide text-muted">
              Setup checklist
            </h2>
            <ul className="space-y-2.5 text-[15px]">
              <Check
                done={!smsIsConsoleOnly()}
                label="SMS provider connected"
                hint="Codes print to the server log until you set SMS_PROVIDER."
              />
              <Check
                done={cloudinaryConfigured()}
                label="Cloudinary connected"
                hint="Needed to upload menu photos, logo and cover."
              />
              <Check
                done={!!restaurant.logoUrl}
                label="Logo uploaded"
                hint="Appearance → Logo."
              />
              <Check
                done={restaurant.taxPercent > 0}
                label="Tax percentage set"
                hint="Profile → GST / tax %."
              />
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

function Line({
  icon,
  label,
  value,
  href,
}: {
  icon: 'cake' | 'tag' | 'gift' | 'trending';
  label: string;
  value: string | number;
  href?: string;
}) {
  const body = (
    <>
      <span className="flex h-7 w-7 items-center justify-center rounded-control bg-surface-2 text-muted">
        <Icon name={icon} size={14} />
      </span>
      <dt className="flex-1 text-[14.5px] text-muted">{label}</dt>
      <dd className="text-[16.5px] font-bold tabular-nums">{value}</dd>
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-2.5 hover:opacity-80">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-2.5">{body}</div>
  );
}

function Check({
  done,
  label,
  hint,
}: {
  done: boolean;
  label: string;
  hint: string;
}) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-pill ${
          done ? 'bg-success text-white' : 'bg-surface-2 text-muted'
        }`}
      >
        <Icon name={done ? 'check' : 'x'} size={12} strokeWidth={3} />
      </span>
      <span>
        <span className={done ? 'font-medium' : 'font-medium text-muted'}>
          {label}
        </span>
        {!done && <span className="block text-[13.5px] text-muted">{hint}</span>}
      </span>
    </li>
  );
}
