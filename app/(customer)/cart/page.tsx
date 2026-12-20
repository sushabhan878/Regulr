import type { Metadata } from 'next';
import { CartView } from '@/components/customer/cart-view';
import { PageHeader } from '@/components/customer/page-header';
import { getActiveTable, getDeviceId, getGuest } from '@/lib/data/guest';
import { getOffersForGuest } from '@/lib/data/offers';
import { gamesConfig, requireRestaurant } from '@/lib/data/restaurant';

// Every guest screen depends on the table cookie and the guest session,
// so it is rendered per request. The menu, offers and restaurant reads
// underneath are still cached and tag-revalidated.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Your cart' };

export default async function CartPage() {
  const restaurant = await requireRestaurant();
  const [table, guest, deviceId] = await Promise.all([
    getActiveTable(restaurant.id),
    getGuest(restaurant.id),
    getDeviceId(),
  ]);
  const allOffers = await getOffersForGuest(restaurant.id, guest, deviceId);
  const config = gamesConfig(restaurant);
  const spinEnabled = config.spin.enabled && config.spin.prizes.length >= 2;

  return (
    <>
      <PageHeader
        title="Your cart"
        subtitle={table ? table.label ?? `Table ${table.number}` : restaurant.name}
        backTo="/"
      />
      <CartView
        currency={restaurant.currency}
        tableLabel={table ? table.label ?? `Table ${table.number}` : null}
        spinEnabled={spinEnabled}
        offers={allOffers
          .filter((o) => o.eligible)
          .map((o) => ({
            id: o.id,
            title: o.title,
            code: o.code,
            minOrder: o.minOrder,
            isPrize: o.isPrize,
          }))}
      />
    </>
  );
}
