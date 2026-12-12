import { cookies } from 'next/headers';
import { badRequest, handler, notFound, ok, parseBody, tooMany, unauthorized } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { getDeviceId, getGuest, getTableByToken } from '@/lib/data/guest';
import { getMenuItemsByIds } from '@/lib/data/menu';
import {
  findOffer,
  prizeWinCount,
  redemptionCount,
} from '@/lib/data/offers';
import { createOrder, OfferUnavailable } from '@/lib/data/orders';
import { getRestaurant } from '@/lib/data/restaurant';
import { INELIGIBLE_MESSAGES, checkEligibility } from '@/lib/offers';
import { TABLE_COOKIE } from '@/lib/session';
import { createOrderSchema } from '@/lib/validation';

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

  const subtotal = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  let offer = null;
  let freeItem = null;

  if (data.offerId || data.offerCode) {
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

  /* ------------------------------- write --------------------------------- */

  let order;
  try {
    ({ order } = await createOrder({
      restaurantId: r.id,
      customerId: guest.id,
      tableId: table?.id ?? null,
      note: data.note ?? null,
      lines,
      offer,
      freeItem,
      taxPercent: r.taxPercent,
    }));
  } catch (e) {
    // Somebody else took the last redemption while this order was being
    // priced. Nothing was written; say so in the offer's own words.
    if (e instanceof OfferUnavailable) {
      return badRequest(INELIGIBLE_MESSAGES[e.reason]);
    }
    throw e;
  }

  return ok(
    {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      subtotal: order.subtotal,
      discount: order.discount,
      tax: order.tax,
      total: order.total,
      tableNumber: table?.number ?? null,
    },
    { status: 201 },
  );
});
