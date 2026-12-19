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
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <MenuManager currency={restaurant.currency} />
      </div>
    </>
  );
}
