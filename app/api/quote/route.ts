import { handler, notFound, ok, parseBody } from '@/lib/api';
import { getDeviceId, getGuest } from '@/lib/data/guest';
import { getMenuItemsByIds } from '@/lib/data/menu';
import {
  findOffer,
  prizeWinCount,
  redemptionCount,
} from '@/lib/data/offers';
import { getRestaurant } from '@/lib/data/restaurant';
import {
  INELIGIBLE_MESSAGES,
  checkEligibility,
  quoteOrder,
} from '@/lib/offers';
import { quoteSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * Prices a cart exactly the way POST /api/orders will, including offer
 * eligibility. The client never computes a total it then sends to the server.
 */
export const POST = handler(async (req: Request) => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const { data, response } = await parseBody(req, quoteSchema);
  if (response) return response;

  const items = await getMenuItemsByIds(
    r.id,
    data.items.map((i) => i.menuItemId),
  );

  const lines = data.items
    .map((l) => {
      const item = items.get(l.menuItemId);
      return item ? { item, quantity: l.quantity, note: l.note ?? null } : null;
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  const unavailable = lines.filter((l) => !l.item.isAvailable).map((l) => l.item.name);

  /*
   * Ids with no row behind them any more - a dish the owner deleted while the
   * guest's cart sat in localStorage.
   *
   * The filter above drops them, which used to be the whole story: the bill
   * came back priced as though those lines had never been added, so a cart of
   * three dishes missing one quoted the other two and said nothing, and a cart
   * where every id had gone quoted zero and offered "Place order - 0". The
   * order route refuses the same cart outright, so the guest was shown a total
   * that could not be bought. We have no name for them here, only the id the
   * client sent; the client still has the name it put in the cart.
   */
  const missing = data.items
    .filter((i) => !items.has(i.menuItemId))
    .map((i) => i.menuItemId);

  const bare = quoteOrder({ lines, taxPercent: r.taxPercent });

  let offerMessage: string | null = null;
  let offer = null;
  let freeItem = null;

  if (data.offerId || data.offerCode) {
    const found = await findOffer(r.id, {
      offerId: data.offerId,
      code: data.offerCode,
    });
    if (!found) {
      offerMessage = 'That code is not valid.';
    } else {
      const guest = await getGuest(r.id);
      const used = guest ? await redemptionCount(found.id, guest.id) : 0;
      const check = checkEligibility({
        offer: found,
        customer: guest,
        subtotal: bare.subtotal,
        redemptions: used,
      });
      const prizeOk = found.isPrize
        ? (await prizeWinCount(
            r.id,
            found.id,
            guest?.id ?? null,
            await getDeviceId(),
          )) > used
        : true;
      if (!prizeOk) {
        offerMessage = 'That prize belongs to a different spin.';
      } else if (check.eligible) {
        offer = found;
        if (found.type === 'free_item') {
          const map = await getMenuItemsByIds(r.id, found.freeItemId ? [found.freeItemId] : []);
          const item = found.freeItemId ? map.get(found.freeItemId) : null;
          if (item?.isAvailable) {
            freeItem = item;
          } else {
            offer = null;
            offerMessage = 'The free item on this offer is off the menu at the moment.';
          }
        }
      } else {
        offerMessage = INELIGIBLE_MESSAGES[check.reason];
      }
    }
  }

  const quote = quoteOrder({ lines, offer, freeItem, taxPercent: r.taxPercent });

  return ok({
    currency: r.currency,
    taxPercent: r.taxPercent,
    subtotal: quote.subtotal,
    discount: quote.discount,
    tax: quote.tax,
    total: quote.total,
    offerId: quote.offerId,
    offerTitle: quote.offerTitle,
    offerMessage,
    freeItemName: freeItem?.name ?? null,
    unavailable,
    missing,
  });
});
