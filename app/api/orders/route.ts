import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { billThreads, diningTables, type Order, type Restaurant } from '@/db/schema';
import { badRequest, fail, handler, notFound, ok, parseBody, tooMany, unauthorized } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getDeviceId, getGuest, getTableByToken } from '@/lib/data/guest';
import { getMenuItemsByIds } from '@/lib/data/menu';
import {
  findOffer,
  prizeWinCount,
  redemptionCount,
} from '@/lib/data/offers';
import { BillChanged, getActiveBill, createOrder, findCheckoutOrder, getOrderDetail, OfferUnavailable, OrderAmountTooLarge } from '@/lib/data/orders';
import { siteUrls } from '@/lib/data/urls';
import { billEmail } from '@/lib/bill-email';
import { getSentMessageId, sendEmail } from '@/lib/email';
import { maskEmail } from '@/lib/utils';
import { getRestaurant } from '@/lib/data/restaurant';
import { INELIGIBLE_MESSAGES, hasBillOffer, checkEligibility } from '@/lib/offers';
import { TABLE_COOKIE } from '@/lib/session';
import { createOrderSchema, uuid } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const POST = handler(async (req: Request) => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const guest = await getGuest(r.id);
  if (!guest || !guest.mobileVerifiedAt) {
    return unauthorized('Verify your mobile number before placing the order.');
  }

  const { data, response } = await parseBody(req, createOrderSchema);
  if (response) return response;

  const rawKey = req.headers.get('idempotency-key');
  const key = rawKey === null ? null : uuid.safeParse(rawKey);
  if (key && !key.success) return badRequest('Invalid checkout key.');
  const checkout = key?.success ? {
    key: key.data,
    fingerprint: createHash('sha256').update(JSON.stringify(data)).digest('hex'),
  } : null;
  if (checkout) {
    const existing = await findCheckoutOrder(r.id, guest.id, checkout.key);
    if (existing) return replayOrder(existing, checkout.fingerprint);
  }

  // Spam shield: per guest and per network.
  const perGuest = await rateLimit(`order:guest:${guest.id}`, 5, 10 * 60);
  if (!perGuest.ok) {
    return tooMany(
      'That is a lot of orders in a few minutes. Please call a steward instead.',
      perGuest.retryAfterSeconds,
    );
  }
  const perIp = await rateLimit(`order:ip:${clientIp(req)}`, 30, 10 * 60);
  if (!perIp.ok) {
    return tooMany('Too many orders from this network.', perIp.retryAfterSeconds);
  }

  /* ------------------------------- items -------------------------------- */

  const itemMap = await getMenuItemsByIds(
    r.id,
    data.items.map((i) => i.menuItemId),
  );

  const missing = data.items.filter((i) => !itemMap.has(i.menuItemId));
  if (missing.length) {
    return badRequest('Some items are no longer on the menu. Refresh and try again.');
  }

  const lines = data.items.map((i) => ({
    item: itemMap.get(i.menuItemId)!,
    quantity: i.quantity,
    note: i.note ?? null,
  }));

  const unavailable = lines.filter((l) => !l.item.isAvailable);
  if (unavailable.length) {
    return badRequest(
      `${unavailable.map((l) => l.item.name).join(', ')} just went off the menu. Remove ${
        unavailable.length === 1 ? 'it' : 'them'
      } to continue.`,
    );
  }

  /* ------------------------------- offer --------------------------------- */

  const bill = await getActiveBill(r.id, guest.id);
  if (data.expectedBillId !== undefined && data.expectedBillId !== (bill?.id ?? null)) {
    return badRequest('Your bill changed. Review the updated total and try again.');
  }
  const subtotal = (bill?.subtotal ?? 0) + lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  let offer = null;
  let freeItem = null;

  if (data.offerId || data.offerCode) {
    if (hasBillOffer(bill)) return badRequest('An offer is already applied to this bill.');
    const found = await findOffer(r.id, {
      offerId: data.offerId,
      code: data.offerCode,
    });
    if (!found) return badRequest('That offer code is not valid.');

    const used = await redemptionCount(found.id, guest.id);
    const check = checkEligibility({
      offer: found,
      customer: guest,
      subtotal,
      redemptions: used,
    });
    if (!check.eligible) return badRequest(INELIGIBLE_MESSAGES[check.reason]);

    if (found.isPrize) {
      const wins = await prizeWinCount(r.id, found.id, guest.id, await getDeviceId());
      if (wins <= used) {
        return badRequest('That prize belongs to a different spin.');
      }
    }

    offer = found;
    if (found.type === 'free_item') {
      const map = found.freeItemId
        ? await getMenuItemsByIds(r.id, [found.freeItemId])
        : new Map();
      freeItem = found.freeItemId ? map.get(found.freeItemId) ?? null : null;

      // Without this the order went through with the offer attached, a
      // discount of zero and a redemption spent: the guest was told their
      // freebie applied and paid full price for everything.
      if (!freeItem || !freeItem.isAvailable) {
        return badRequest(
          'The free item on this offer is off the menu at the moment, so the offer cannot be applied.',
        );
      }
    }
  }

  /* ------------------------------- table --------------------------------- */

  const jar = await cookies();
  const token = data.tableToken ?? jar.get(TABLE_COOKIE)?.value ?? null;
  const table = token ? await getTableByToken(r.id, token) : null;
  if (token && !table) return badRequest('This table QR code is no longer active. Scan your table’s current code or ask a member of staff.');

  /* ------------------------------- write --------------------------------- */

  let result;
  try {
    result = await createOrder({
      restaurantName: r.name,
      restaurantId: r.id,
      customerId: guest.id,
      checkout,
      expectedBillId: data.expectedBillId === undefined ? bill?.id ?? null : data.expectedBillId,
      expectedTotal: data.expectedTotal,
      tableId: table?.id ?? null,
      note: data.note ?? null,
      billEmail: data.email ?? null,
      lines,
      offer,
      freeItem,
      taxPercent: r.taxPercent,
    });
  } catch (e) {
    // Somebody else took the last redemption while this order was being
    // priced. Nothing was written; say so in the offer's own words.
    if (e instanceof BillChanged) return badRequest('Your bill changed. Review the updated total and try again.');
    if (e instanceof OfferUnavailable) {
      return badRequest(INELIGIBLE_MESSAGES[e.reason]);
    }
    if (e instanceof OrderAmountTooLarge) return badRequest('This order is too large. Please ask a member of staff.');
    throw e;
  }

  /* ------------------------------- bill --------------------------------- */

  const { order, billEmail: billTo, updated } = result;
  if (result.replayed && checkout) return replayOrder(order, checkout.fingerprint);

  // After the response: the guest should not wait on the mail provider, and
  // a failed send must not look like a failed order.
  if (billTo) {
    const to = billTo;
    const addedItems = updated
      ? lines.map((l) => ({
          name: l.item.name,
          price: l.item.price,
          quantity: l.quantity,
          note: l.note ?? null,
        }))
      : undefined;
    after(() => sendBill(r, order.id, to, guest.name, updated, addedItems));
  }

  return orderResponse(order, table?.number ?? null, billTo, updated ? 200 : 201, updated);
});

async function replayOrder(order: Order, fingerprint: string) {
  if (order.checkoutFingerprint !== fingerprint) {
    return fail(409, 'checkout_conflict', 'This checkout key was already used for a different order.');
  }
  const table = order.tableId ? await db.query.diningTables.findFirst({
    columns: { number: true },
    where: and(eq(diningTables.id, order.tableId), eq(diningTables.restaurantId, order.restaurantId)),
  }) : null;
  return orderResponse(order, table?.number ?? null, null, 200);
}

function orderResponse(
  order: Order,
  tableNumber: number | null,
  billEmail: string | null,
  status: number,
  updated = false,
) {
  return ok({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    total: order.total,
    tableNumber,
    updated,
    /** Masked: where the bill is queued to be emailed, if anywhere. */
    billSentTo: billEmail ? maskEmail(billEmail) : null,
  }, { status });
}

async function sendBill(
  r: Restaurant,
  orderId: string,
  to: string,
  guestName: string,
  updated = false,
  addedItems?: { name: string; price: number; quantity: number; note: string | null }[],
) {
  try {
    const [detail, thread] = await Promise.all([
      getOrderDetail(r.id, orderId),
      db.query.billThreads.findFirst({ where: eq(billThreads.orderId, orderId) }),
    ]);
    if (!detail || !thread || thread.recipient !== to) return;
    if (updated && thread.providerId && !thread.messageId) {
      thread.messageId = await getSentMessageId(thread.providerId);
    }
    const urls = await siteUrls({ restaurantId: r.id, slug: r.slug }).catch(() => null);
    const result = await sendEmail(
      billEmail({
        thread,
        to,
        guestName,
        restaurant: {
          name: r.name,
          address: r.address,
          phone: r.phone,
          currency: r.currency,
          taxPercent: r.taxPercent,
        },
        order: {
          id: detail.id,
          orderNumber: detail.orderNumber,
          createdAt: detail.createdAt,
          subtotal: detail.subtotal,
          discount: detail.discount,
          tax: detail.tax,
          total: detail.total,
          note: detail.note,
          offerTitle: detail.offerTitle,
          tableLabel:
            detail.tableLabel ?? (detail.tableNumber ? `Table ${detail.tableNumber}` : null),
          items: detail.items.map((i) => ({
            name: i.nameSnapshot,
            price: i.priceSnapshot,
            quantity: i.quantity,
            note: i.note,
          })),
        },
        updated,
        addedItems,
        orderUrl: urls ? `${urls.menu.replace(/\/$/, '')}/order/${orderId}` : null,
      }),
    );
    // The first successful delivery anchors all later updates. Never
    // replace its provider ID with one from a subsequent reply.
    if (result.ok && result.providerId && !thread.providerId) {
      await db.update(billThreads).set({ providerId: result.providerId })
        .where(and(eq(billThreads.orderId, orderId), isNull(billThreads.providerId)));
    } else if (thread.messageId) {
      await db.update(billThreads).set({ messageId: thread.messageId })
        .where(and(eq(billThreads.orderId, orderId), isNull(billThreads.messageId)));
    }
    if (!result.ok) console.error(`[bill] not sent for order ${orderId}: ${result.detail ?? 'unknown'}`);
  } catch (err) {
    console.error(`[bill] failed for order ${orderId}`, err);
  }
}
