import { MenuManager } from '@/components/admin/menu-manager';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function MenuAdminPage() {
  const { restaurant } = await adminPageContext();
  return (
    <>
      <PageTitle
        title="Menu"
        subtitle="Categories, dishes, photos and availability. Guests see changes on their next refresh."
      />
      <MenuManager currency={restaurant.currency} />
    </>
  );
}
