import { handler, notFound, ok } from '@/lib/api';
import { getGuest } from '@/lib/data/guest';
import { getOrderDetail } from '@/lib/data/orders';
import { getRestaurant } from '@/lib/data/restaurant';
import { uuid } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Status polling for the guest's confirmation screen. Own orders only. */
export const GET = handler(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    if (!uuid.safeParse(id).success) return notFound('We could not find that order.');
    const r = await getRestaurant();
    if (!r) return notFound('No restaurant configured.');

    const order = await getOrderDetail(r.id, id);
    if (!order) return notFound('We could not find that order.');

    const guest = await getGuest(r.id);
    if (!guest || guest.id !== order.customerId) {
      return notFound('We could not find that order.');
    }

    return ok({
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
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items: order.items,
      currency: r.currency,
    });
  },
);
