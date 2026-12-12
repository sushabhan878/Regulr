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
      <OrdersBoard currency={restaurant.currency} />
    </>
  );
}
