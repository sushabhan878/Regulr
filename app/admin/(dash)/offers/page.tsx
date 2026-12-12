import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { menuItems } from '@/db/schema';
import { OffersManager } from '@/components/admin/offers-manager';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function OffersAdminPage() {
  const { restaurant } = await adminPageContext();
  const items = await db
    .select({ id: menuItems.id, name: menuItems.name })
    .from(menuItems)
    .where(eq(menuItems.restaurantId, restaurant.id))
    .orderBy(asc(menuItems.name));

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
