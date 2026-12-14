import { OffersManager } from '@/components/admin/offers-manager';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';
import { getMenuItemNames } from '@/lib/data/menu';

export const dynamic = 'force-dynamic';

export default async function OffersAdminPage() {
  const { restaurant } = await adminPageContext();
  const items = await getMenuItemNames(restaurant.id);

  return (
    <>
      <PageTitle
        title="Offers"
        subtitle="Discounts, birthday treats, win-back coupons and wheel prizes"
      />
      <OffersManager currency={restaurant.currency} menuItems={items} />
    </>
  );
}
