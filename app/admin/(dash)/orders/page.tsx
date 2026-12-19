import { OrdersBoard } from '@/components/admin/orders-board';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  const { restaurant } = await adminPageContext();
  return (
    <>
      <PageTitle
        title="Orders"
        subtitle="Refreshes on its own every 10 seconds"
      />
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <OrdersBoard currency={restaurant.currency} />
      </div>
    </>
  );
}
