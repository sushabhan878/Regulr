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
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Restaurants" value={n(stats.restaurants.total)} hint={`${stats.restaurants.active} active · ${stats.restaurants.suspended} suspended`} />
        <Stat label="New restaurants" value={n(stats.restaurants.newWeek)} hint={`this week · ${stats.restaurants.newMonth} this month`} />
        <Stat label="Signup requests" value={n(stats.signups.open)} hint={`to do · ${stats.signups.week} this week · ${stats.signups.converted30} created in 30d`} />
        <Stat label="Orders, 30 days" value={n(stats.orders.last30)} hint={`${inr(stats.orders.value30)} · ${n(stats.guests.new30)} new guests`} />
      </section>
      <Restaurants rows={rows} domain={platformDomain()} />
    </div>
  );
}
