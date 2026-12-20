import { redirect } from 'next/navigation';
import { OffersManager } from '@/components/admin/offers-manager';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext, canEdit } from '@/lib/auth';
import { getMenuItemNames } from '@/lib/data/menu';

export const dynamic = 'force-dynamic';

export default async function OffersAdminPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin/orders');
  const items = await getMenuItemNames(restaurant.id);

  return (
    <>
      <PageTitle
        title="Offers"
        subtitle="Discounts, birthday treats, win-back coupons and wheel prizes"
      />
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <OffersManager currency={restaurant.currency} menuItems={items} />
      </div>
    </>
  );
}
