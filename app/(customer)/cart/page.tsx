import type { Metadata } from 'next';
import { CartView } from '@/components/customer/cart-view';
import { PageHeader } from '@/components/customer/page-header';
import { getActiveTable } from '@/lib/data/guest';
import { requireRestaurant } from '@/lib/data/restaurant';

// Every guest screen depends on the table cookie and the guest session,
// so it is rendered per request. The menu, offers and restaurant reads
// underneath are still cached and tag-revalidated.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Your cart' };

export default async function CartPage() {
  const restaurant = await requireRestaurant();
  const table = await getActiveTable(restaurant.id);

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
      />
    </>
  );
}
