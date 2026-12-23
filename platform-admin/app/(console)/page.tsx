import { Restaurants } from '@/components/restaurants';
import { Stat } from '@/components/stat';
import { platformDomain } from '@/lib/config';
import { getStats, listRestaurants } from '@/lib/data';

export const dynamic = 'force-dynamic';

const inr = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(paise / 100);

export default async function RestaurantsPage() {
  const [stats, rows] = await Promise.all([getStats(), listRestaurants()]);
  const n = (v: number) => v.toLocaleString('en-IN');

  return (
    <div className="space-y-6">
      <h1 className="console-title">Restaurants</h1>
      <section aria-label="Platform overview" className="grid grid-cols-2 gap-3 min-[880px]:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        <Stat icon="restaurants" label="Total restaurants" value={n(stats.restaurants.total)} hint={`${stats.restaurants.active} active · ${stats.restaurants.suspended} suspended`} />
        <Stat icon="plus" label="New in 7 days" value={n(stats.restaurants.newWeek)} hint={`${stats.restaurants.newMonth} this month`} />
        <Stat icon="signups" label="Open requests" value={n(stats.signups.open)} hint={`${stats.signups.week} new in 7 days · ${stats.signups.converted30} converted in 30 days`} />
        <Stat icon="orders" label="Orders in 30 days" value={n(stats.orders.last30)} hint={`${inr(stats.orders.value30)} · ${n(stats.guests.new30)} new guests`} />
      </section>
      <Restaurants rows={rows} domain={platformDomain()} />
    </div>
  );
}
