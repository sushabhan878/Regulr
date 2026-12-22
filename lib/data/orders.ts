/** Order placement and reads. The write path runs in one transaction. */
import { and, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  billThreads,
  counters,
  customers,
  diningTables,
  offerRedemptions,
  offers,
  orderItems,
  orders,
  type MenuItem,
  type Offer,
  type Order,
  type OrderStatus,
} from '@/db/schema';
import { quoteOrder, type QuoteLine } from '@/lib/offers';
import { combinedPrice, hasBillOffer, snapshotOffer } from '@/lib/offers';
import { billSubject } from '@/lib/bill-email';
import { localDayKey } from '@/lib/time';

const ACTIVE_BILL_WINDOW_MS = 3 * 60 * 60 * 1000; // 3 hours

/* ------------------------------ order number ----------------------------- */

/**
 * Atomic per-restaurant, per-day counter: "261213-012" (YYMMDD-NNN).
 *
 * The day is the restaurant's local day (APP_TIMEZONE), not UTC's, so the
 * count restarts at local midnight rather than at 05:30 in India.
 */
async function nextOrderNumber(restaurantId: string, executor: Pick<typeof db, 'execute'>): Promise<string> {
  const day = localDayKey();
  const key = `order:${restaurantId}:${day}`;
  const rows = await executor.execute(sql`
    INSERT INTO counters (key, value) VALUES (${key}, 1)
    ON CONFLICT (key) DO UPDATE SET value = counters.value + 1, updated_at = now()
    RETURNING value
  `);
  const n = Number((rows.rows?.[0] as { value?: number } | undefined)?.value ?? 1);
  return `${day}-${String(n).padStart(3, '0')}`;
}

/* -------------------------------- create --------------------------------- */

export class BillChanged extends Error {}

function activeWhere(restaurantId: string, customerId: string) {
  return and(
    eq(orders.restaurantId, restaurantId),
    eq(orders.customerId, customerId),
    ne(orders.status, 'cancelled'),
    gte(orders.createdAt, new Date(Date.now() - ACTIVE_BILL_WINDOW_MS)),
  );
}

export function getActiveBill(restaurantId: string, customerId: string) {
  return db.query.orders.findFirst({
    where: activeWhere(restaurantId, customerId),
    orderBy: desc(orders.createdAt),
  });
}

export type CreateOrderInput = {
  restaurantName: string;
  expectedBillId?: string | null;
  expectedTotal?: number;
  restaurantId: string;
  customerId: string;
  checkout: { key: string; fingerprint: string } | null;
  tableId: string | null;
  note: string | null;
  billEmail: string | null;
  lines: { item: MenuItem; quantity: number; note?: string | null }[];
  offer: Offer | null;
  freeItem: MenuItem | null;
  taxPercent: number;
};

/**
 * An offer that ran out between the eligibility check and the write.
 *
 * `checkEligibility` runs in the route against a row read moments earlier.
 * That read is not a reservation, so between it and the insert the last
 * redemption can be taken by somebody else - and before this existed both
 * guests passed the check and both incremented `usedCount`, leaving the
 * restaurant honouring more redemptions than it offered. Thrown from inside
 * the transaction, so the order rolls back with it and the guest is told the
 * offer is gone rather than quietly charged the undiscounted total.
 */
export class OfferUnavailable extends Error {
  constructor(readonly reason: 'usage_limit' | 'per_customer_limit') {
    super(reason);
    this.name = 'OfferUnavailable';
  }
}

export class OrderAmountTooLarge extends Error {}
export class OrderStatusConflict extends Error {}

export type CreateOrderResult = {
  order: Order;
  replayed: boolean;
  /** True when the items were added to an existing active bill (same 3h session). */
  updated: boolean;
  billEmail: string | null;
};

export async function findCheckoutOrder(
  restaurantId: string,
  customerId: string,
  key: string,
  executor: Pick<typeof db, 'query'> = db,
) {
  return executor.query.orders.findFirst({
    where: and(eq(orders.restaurantId, restaurantId), eq(orders.customerId, customerId), eq(orders.checkoutKey, key)),
  });
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const quoteLines: QuoteLine[] = input.lines.map((l) => ({
    item: l.item,
    quantity: l.quantity,
    note: l.note ?? null,
  }));

  const quote = quoteOrder({
    lines: quoteLines,
    offer: input.offer,
    freeItem: input.freeItem,
    taxPercent: input.taxPercent,
  });
  if (quote.subtotal > 2_147_483_647 || quote.total > 2_147_483_647) {
    throw new OrderAmountTooLarge();
  }

  return db.transaction(async (tx) => {
    // The first recipient and subject belong to the bill, even if the guest
    // profile or restaurant name changes between rounds.
    async function billRecipient(order: Order, address: string | null, updated: boolean) {
      if (updated) {
        const existing = await tx.query.billThreads.findFirst({
          where: eq(billThreads.orderId, order.id),
        });
        if (existing) return existing.recipient;
      }
      if (address) {
        await tx.insert(billThreads).values({
          orderId: order.id,
          recipient: address,
          subject: billSubject(input.restaurantName, order.orderNumber),
        });
      }
      return address;
    }

    // Serialize retries for this customer before claiming an offer or writing an order.
    await tx.select({ id: customers.id }).from(customers)
      .where(and(eq(customers.id, input.customerId), eq(customers.restaurantId, input.restaurantId)))
      .for('update');
    if (input.checkout) {
      const existing = await findCheckoutOrder(input.restaurantId, input.customerId, input.checkout.key, tx);
      if (existing) return { order: existing, replayed: true, updated: false, billEmail: null };
    }

    // If this guest already has a non-cancelled bill from the last 3 hours,
    // append the new items to that same bill instead of creating a separate one.
    const [activeBill] = await tx.select().from(orders)
      .where(activeWhere(input.restaurantId, input.customerId))
      .orderBy(desc(orders.createdAt)).limit(1).for('update');
    if (input.expectedBillId !== undefined && input.expectedBillId !== (activeBill?.id ?? null)) {
      throw new BillChanged();
    }

    if (activeBill) {
      if (input.offer && hasBillOffer(activeBill)) throw new BillChanged();
      const appliedOffer = input.offer;
      if (appliedOffer) await claimOffer(tx, appliedOffer.id, input.customerId);

      // Only add the free item if we are actually applying its offer right now.
      const linesToAdd = appliedOffer ? quote.lines : quote.lines.filter((l) => !l.free);

      await tx.insert(orderItems).values(
        linesToAdd.map((l) => ({
          restaurantId: input.restaurantId,
          orderId: activeBill.id,
          menuItemId: l.item.id,
          nameSnapshot: l.free ? `${l.item.name} (free)` : l.item.name,
          priceSnapshot: l.item.price,
          quantity: l.quantity,
          note: l.note ?? null,
        })),
      );

      const effectiveOfferId = activeBill.offerId ?? appliedOffer?.id ?? null;
      const { subtotal: combinedSubtotal, discount: combinedDiscount, tax: combinedTax, total: combinedTotal }
        = combinedPrice(activeBill, quote, appliedOffer, input.taxPercent);
      if (input.expectedTotal !== undefined && input.expectedTotal !== combinedTotal) throw new BillChanged();

      if (combinedSubtotal > 2_147_483_647 || combinedTotal > 2_147_483_647) {
        throw new OrderAmountTooLarge();
      }

      const mergedNote = [activeBill.note, input.note].filter(Boolean).join(' · ') || null;
      const nextStatus: OrderStatus =
        activeBill.status === 'ready' || activeBill.status === 'served'
          ? 'new'
          : activeBill.status;

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          checkoutKey: input.checkout?.key ?? activeBill.checkoutKey,
          checkoutFingerprint: input.checkout?.fingerprint ?? activeBill.checkoutFingerprint,
          tableId: input.tableId ?? activeBill.tableId,
          status: nextStatus,
          subtotal: combinedSubtotal,
          discount: combinedDiscount,
          tax: combinedTax,
          total: combinedTotal,
          offerId: effectiveOfferId,
          offerSnapshot: appliedOffer ? snapshotOffer(appliedOffer) : activeBill.offerSnapshot,
          note: mergedNote,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, activeBill.id))
        .returning();

      const spentDelta = combinedTotal - activeBill.total;
      const [customer] = await tx
        .update(customers)
        .set({
          totalSpent: sql`${customers.totalSpent} + ${spentDelta}`,
          lastVisitAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(customers.id, input.customerId), eq(customers.restaurantId, input.restaurantId)))
        .returning({ email: customers.email });

      if (appliedOffer) {
        await tx
          .update(offers)
          .set({ usedCount: sql`${offers.usedCount} + 1`, updatedAt: new Date() })
          .where(eq(offers.id, appliedOffer.id));

        await tx.insert(offerRedemptions).values({
          restaurantId: input.restaurantId,
          offerId: appliedOffer.id,
          customerId: input.customerId,
          orderId: activeBill.id,
        });
      }

      return {
        order: updatedOrder,
        replayed: false,
        updated: true,
        billEmail: await billRecipient(updatedOrder, customer.email ?? input.billEmail, true),
      };
    }

    if (input.expectedTotal !== undefined && input.expectedTotal !== quote.total) throw new BillChanged();
    // Before anything is written: take the offer row, and re-check the limits
    // against what it says now rather than what it said in the route.
    if (input.offer) await claimOffer(tx, input.offer.id, input.customerId);
    const orderNumber = await nextOrderNumber(input.restaurantId, tx);

    const [order] = await tx
      .insert(orders)
      .values({
        restaurantId: input.restaurantId,
        orderNumber,
        checkoutKey: input.checkout?.key ?? null,
        checkoutFingerprint: input.checkout?.fingerprint ?? null,
        tableId: input.tableId,
        customerId: input.customerId,
        status: 'new',
        subtotal: quote.subtotal,
        discount: quote.discount,
        tax: quote.tax,
        total: quote.total,
        offerId: quote.offerId,
        offerSnapshot: input.offer ? snapshotOffer(input.offer) : null,
        note: input.note,
      })
      .returning();

    await tx.insert(orderItems).values(
      quote.lines.map((l) => ({
        restaurantId: input.restaurantId,
        orderId: order.id,
        menuItemId: l.item.id,
        nameSnapshot: l.free ? `${l.item.name} (free)` : l.item.name,
        priceSnapshot: l.item.price,
        quantity: l.quantity,
        note: l.note ?? null,
      })),
    );

    // The guest just became a (returning) customer.
    const [customer] = await tx
      .update(customers)
      .set({
        visitCount: sql`${customers.visitCount} + 1`,
        totalSpent: sql`${customers.totalSpent} + ${quote.total}`,
        lastVisitAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(customers.id, input.customerId), eq(customers.restaurantId, input.restaurantId)))
      .returning({ email: customers.email });

    if (input.offer) {
      await tx
        .update(offers)
        .set({ usedCount: sql`${offers.usedCount} + 1`, updatedAt: new Date() })
        .where(eq(offers.id, input.offer.id));

      await tx.insert(offerRedemptions).values({
        restaurantId: input.restaurantId,
        offerId: input.offer.id,
        customerId: input.customerId,
        orderId: order.id,
      });
    }

    return { order, replayed: false, updated: false, billEmail: await billRecipient(order, customer.email ?? input.billEmail, false) };
  });
}

/**
 * Lock one offer and confirm it still has room, for this guest and overall.
 *
 * `FOR UPDATE` holds the row until the transaction ends, so a second order
 * using the SAME offer waits here rather than racing past. Orders that use a
 * different offer, or none, are unaffected - the lock is one row wide, held for
 * the few milliseconds the insert takes.
 *
 * The limits are read back from the locked row, not taken from the caller's
 * copy, because the caller's copy is exactly the stale thing being guarded
 * against.
 */
async function claimOffer(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  offerId: string,
  customerId: string,
): Promise<void> {
  const res = await tx.execute(sql`
    SELECT used_count, usage_limit, per_customer_limit
    FROM offers
    WHERE id = ${offerId}
    FOR UPDATE
  `);
  const row = (res as unknown as { rows?: Row[] }).rows?.[0];

  // Deleted between the check and here. Treat it as spent rather than 500.
  if (!row) throw new OfferUnavailable('usage_limit');

  if (row.usage_limit > 0 && row.used_count >= row.usage_limit) {
    throw new OfferUnavailable('usage_limit');
  }

  if (row.per_customer_limit > 0) {
    const [counted] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(offerRedemptions)
      .where(
        and(
          eq(offerRedemptions.offerId, offerId),
          eq(offerRedemptions.customerId, customerId),
        ),
      );
    if (Number(counted?.n ?? 0) >= row.per_customer_limit) {
      throw new OfferUnavailable('per_customer_limit');
    }
  }
}

type Row = {
  used_count: number;
  usage_limit: number;
  per_customer_limit: number;
};

/* --------------------------------- reads --------------------------------- */

export type OrderDetail = Order & {
  items: { id: string; nameSnapshot: string; priceSnapshot: number; quantity: number; note: string | null }[];
  tableNumber: number | null;
  tableLabel: string | null;
  customerName: string | null;
  customerMobile: string | null;
  offerTitle: string | null;
};

export async function getOrderDetail(
  restaurantId: string,
  orderId: string,
): Promise<OrderDetail | null> {
  const [row] = await db
    .select({
      order: orders,
      tableNumber: diningTables.number,
      tableLabel: diningTables.label,
      customerName: customers.name,
      customerMobile: customers.mobile,
      offerTitle: offers.title,
    })
    .from(orders)
    .leftJoin(diningTables, eq(orders.tableId, diningTables.id))
    .leftJoin(customers, eq(orders.customerId, customers.id))
    .leftJoin(offers, eq(orders.offerId, offers.id))
    .where(and(eq(orders.restaurantId, restaurantId), eq(orders.id, orderId)))
    .limit(1);

  if (!row) return null;

  const items = await db
    .select({
      id: orderItems.id,
      nameSnapshot: orderItems.nameSnapshot,
      priceSnapshot: orderItems.priceSnapshot,
      quantity: orderItems.quantity,
      note: orderItems.note,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  return {
    ...row.order,
    items,
    tableNumber: row.tableNumber ?? null,
    tableLabel: row.tableLabel ?? null,
    customerName: row.customerName ?? null,
    customerMobile: row.customerMobile ?? null,
    offerTitle: row.order.offerSnapshot?.title ?? row.offerTitle ?? null,
  };
}

export type OrderListRow = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: number;
  createdAt: Date;
  tableNumber: number | null;
  customerName: string | null;
  customerMobile: string | null;
  itemCount: number;
};

export async function listOrders(
  restaurantId: string,
  opts: { status?: OrderStatus | 'open'; tableId?: string; limit?: number } = {},
): Promise<OrderListRow[]> {
  const conditions = [eq(orders.restaurantId, restaurantId)];
  if (opts.status === 'open') {
    conditions.push(inArray(orders.status, ['new', 'preparing', 'ready']));
  } else if (opts.status) {
    conditions.push(eq(orders.status, opts.status));
  }
  if (opts.tableId) conditions.push(eq(orders.tableId, opts.tableId));

  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      total: orders.total,
      createdAt: orders.createdAt,
      tableNumber: diningTables.number,
      customerName: customers.name,
      customerMobile: customers.mobile,
      itemCount: sql<number>`(
        SELECT COALESCE(SUM(oi.quantity), 0)::int
        FROM order_items oi WHERE oi.order_id = ${orders.id}
      )`,
    })
    .from(orders)
    .leftJoin(diningTables, eq(orders.tableId, diningTables.id))
    .leftJoin(customers, eq(orders.customerId, customers.id))
    .where(and(...conditions))
    .orderBy(desc(orders.createdAt))
    .limit(opts.limit ?? 100);

  return rows as OrderListRow[];
}

export async function updateOrderStatus(
  restaurantId: string,
  orderId: string,
  status: OrderStatus,
) {
  const allowedFrom: Record<OrderStatus, OrderStatus[]> = {
    new: ['new'],
    preparing: ['new', 'preparing'],
    ready: ['preparing', 'ready'],
    served: ['ready', 'served'],
    cancelled: ['new', 'preparing', 'ready', 'cancelled'],
  };
  const scope = and(eq(orders.restaurantId, restaurantId), eq(orders.id, orderId));
  const [row] = await db
    .update(orders)
    .set({ status, updatedAt: sql`case when ${orders.status} = ${status} then ${orders.updatedAt} else now() end` })
    .where(and(scope, inArray(orders.status, allowedFrom[status])))
    .returning();
  if (row) return row;

  const [existing] = await db.select({ id: orders.id }).from(orders).where(scope);
  if (existing) throw new OrderStatusConflict();
  return null;
}

/** Live status for the guest's confirmation screen. */
export async function getOrderStatus(restaurantId: string, orderId: string) {
  const [row] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      total: orders.total,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .from(orders)
    .where(and(eq(orders.restaurantId, restaurantId), eq(orders.id, orderId)))
    .limit(1);
  return row ?? null;
}

