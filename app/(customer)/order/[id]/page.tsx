import type { Metadata } from 'next';
import Link from 'next/link';
import { OrderStatusView } from '@/components/customer/order-status';
import { EmptyState } from '@/components/ui/empty';
import { getGuest } from '@/lib/data/guest';
import { getOrderDetail } from '@/lib/data/orders';
import { requireRestaurant } from '@/lib/data/restaurant';
import { uuid } from '@/lib/validation';

export const metadata: Metadata = { title: 'Your order' };
export const dynamic = 'force-dynamic';

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const restaurant = await requireRestaurant();
  const [order, guest] = await Promise.all([
    uuid.safeParse(id).success ? getOrderDetail(restaurant.id, id) : null,
    getGuest(restaurant.id),
  ]);

  if (!order || !guest || guest.id !== order.customerId) {
    return (
      <EmptyState
        icon="alert"
        title="Order not found"
        body="This order does not belong to this device, or it no longer exists."
        action={
          <Link href="/" className="btn-primary">
            Back to the menu
          </Link>
        }
      />
    );
  }

  return (
    <OrderStatusView
      initial={{
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        subtotal: order.subtotal,
        discount: order.discount,
        tax: order.tax,
        total: order.total,
        note: order.note,
        offerTitle: order.offerTitle,
        tableNumber: order.tableNumber,
        createdAt: order.createdAt.toISOString(),
        items: order.items,
        currency: restaurant.currency,
      }}
      billEmail={guest.email}
    />
  );
}
