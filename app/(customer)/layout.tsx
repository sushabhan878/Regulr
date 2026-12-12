import { CustomerFrame } from '@/components/customer/frame';
import { requireRestaurant } from '@/lib/data/restaurant';
import { requireSurface } from '@/lib/data/tenant';

// Every guest screen depends on the table cookie and the guest session,
// so it is rendered per request. The menu, offers and restaurant reads
// underneath are still cached and tag-revalidated.
export const dynamic = 'force-dynamic';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A domain connected as a dashboard does not serve the menu. Middleware
  // enforces this for the platform's own hostnames; a custom one needs the
  // database, so it is checked here.
  await requireSurface('menu');

  const restaurant = await requireRestaurant();

  return <CustomerFrame currency={restaurant.currency}>{children}</CustomerFrame>;
}
