import { AppHeader } from '@/components/customer/app-header';
import { MenuBrowser } from '@/components/customer/menu-browser';
import { CustomerFrame } from '@/components/customer/frame';
import { EmptyState } from '@/components/ui/empty';
import { PublishedWebsite } from '@/components/site/published-website';
import { getActiveTable } from '@/lib/data/guest';
import { getMenu } from '@/lib/data/menu';
import { requireRestaurant } from '@/lib/data/restaurant';
import { currentTenant, requireSurface } from '@/lib/data/tenant';
import { websiteMetadata } from '@/lib/data/site';

// Every guest screen depends on the table cookie and the guest session,
// so it is rendered per request. The menu, offers and restaurant reads
// underneath are still cached and tag-revalidated.
export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const tenant = await currentTenant();
  return tenant.kind === 'found' && tenant.surface === 'site'
    ? websiteMetadata(tenant.restaurant)
    : {};
}

export default async function MenuPage() {
  const tenant = await currentTenant();
  if (tenant.kind === 'found' && tenant.surface === 'site') {
    return <PublishedWebsite restaurant={tenant.restaurant} />;
  }
  await requireSurface('menu');
  const restaurant = await requireRestaurant();
  const [menu, table] = await Promise.all([
    getMenu(restaurant.id),
    getActiveTable(restaurant.id),
  ]);

  return (
    <CustomerFrame currency={restaurant.currency}>
      <AppHeader restaurant={restaurant} table={table} showCover />
      {menu.length === 0 ? (
        <EmptyState
          icon="utensils"
          title="The menu is being set up"
          body="The kitchen has not published any dishes yet. Please ask a steward."
        />
      ) : (
        <MenuBrowser categories={menu} currency={restaurant.currency} />
      )}
    </CustomerFrame>
  );
}
