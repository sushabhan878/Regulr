import { redirect } from 'next/navigation';
import { PageTitle } from '@/components/admin/page-title';
import { TablesManager } from '@/components/admin/tables-manager';
import { adminPageContext, canEdit } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function TablesAdminPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin/orders');
  // The QR codes have to carry this restaurant's own guest address, not the
  // deployment's: they get printed and stuck to tables.
  const urls = await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug });

  return (
    <>
      <PageTitle
        title="Tables & QR"
        subtitle="One QR per table. Scanning it opens the menu with that table already selected."
      />
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <TablesManager baseUrl={urls.menu} />
      </div>
    </>
  );
}
