import { AdminShell } from '@/components/admin/shell';
import { adminPageContext, canEdit } from '@/lib/auth';
import { membershipsFor } from '@/lib/data/accounts';
import { listOrders } from '@/lib/data/orders';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware guards /admin/*, but this is the check that matters: it is also
  // what tells every page below which restaurant the session is working in.
  const { session, restaurant } = await adminPageContext();

  const [open, memberships, urls] = await Promise.all([
    listOrders(restaurant.id, { status: 'open', limit: 200 }),
    membershipsFor({
      id: session.sub,
      isPlatformAdmin: Boolean(session.platform),
    }),
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
  ]);

  return (
    <AdminShell
      restaurantName={restaurant.name}
      adminEmail={session.email}
      adminName={session.name ?? null}
      role={session.role}
      currentRestaurantId={restaurant.id}
      restaurants={memberships.map((m) => ({
        id: m.restaurantId,
        name: m.name,
      }))}
      openOrders={open.length}
      guestUrl={urls.menu}
      showWebsiteEditor={restaurant.websiteMode === 'hosted' && canEdit(session)}
    >
      {children}
    </AdminShell>
  );
}
