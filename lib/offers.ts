/**
 * Offer eligibility and order pricing.
 *
 * Deliberately free of any database import: the customer app and the admin
 * both import these helpers into client components, and pulling the Postgres
 * driver into a browser bundle would cost ~60 KB for nothing. The one query
 * this logic needs, `redemptionCount`, lives in lib/data/offers.ts.
 */
import type {
  Customer,
  MenuItem,
  Offer,
  OfferAudience,
  OfferType,
} from '@/db/schema';
import type { Order as Bill } from '@/db/schema';
import { formatMoney, taxOn } from './money';

/* ------------------------------ audiences -------------------------------- */

/** Birthday week = the 7 days centred on the birthday (3 before, 3 after). */
export function isBirthdayWeek(dob: string | null | undefined, now = new Date()): boolean {
  if (!dob) return false;
  const [, m, d] = dob.split('-').map(Number);
  if (!m || !d) return false;
  const year = now.getUTCFullYear();
  const candidates = [year - 1, year, year + 1].map(
    (y) => new Date(Date.UTC(y, m - 1, d)),
  );
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return candidates.some(
    (c) => Math.abs(c.getTime() - today) <= 3 * 864e5,
  );
}

export const WIN_BACK_DAYS = 45;

export function isWinBack(customer: Customer | null, now = new Date()): boolean {
  if (!customer?.lastVisitAt) return false;
  return now.getTime() - new Date(customer.lastVisitAt).getTime() > WIN_BACK_DAYS * 864e5;
}

/* ----------------------------- eligibility ------------------------------- */

export type Ineligible =
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'audience'
  | 'usage_limit'
  | 'per_customer_limit'
  | 'min_order';

export type Eligibility = { eligible: true } | { eligible: false; reason: Ineligible };

export const INELIGIBLE_MESSAGES: Record<Ineligible, string> = {
  inactive: 'This offer is no longer running.',
  not_started: 'This offer has not started yet.',
  expired: 'This offer has expired.',
  audience: 'This offer is not available on your account.',
  usage_limit: 'This offer has been fully claimed.',
  per_customer_limit: 'You have already used this offer.',
  min_order: 'Your order is below the minimum for this offer.',
};

type EligibilityInput = {
  offer: Offer;
  customer?: Customer | null;
  subtotal?: number;
  /** How many times this customer has already redeemed it. */
  redemptions?: number;
  now?: Date;
};

export function checkEligibility({
  offer,
  customer = null,
  subtotal,
  redemptions = 0,
  now = new Date(),
}: EligibilityInput): Eligibility {
  if (!offer.isActive) return { eligible: false, reason: 'inactive' };
  if (offer.startsAt && new Date(offer.startsAt) > now)
    return { eligible: false, reason: 'not_started' };
  if (offer.endsAt && new Date(offer.endsAt) < now)
    return { eligible: false, reason: 'expired' };
  if (offer.usageLimit > 0 && offer.usedCount >= offer.usageLimit)
    return { eligible: false, reason: 'usage_limit' };
  if (offer.perCustomerLimit > 0 && redemptions >= offer.perCustomerLimit)
    return { eligible: false, reason: 'per_customer_limit' };

  switch (offer.audience) {
    case 'new':
      if (customer && customer.visitCount > 0)
        return { eligible: false, reason: 'audience' };
      break;
    case 'returning':
      if (!customer || customer.visitCount < 1)
        return { eligible: false, reason: 'audience' };
      break;
    case 'birthday':
      if (!customer || !isBirthdayWeek(customer.dob, now))
        return { eligible: false, reason: 'audience' };
      break;
    case 'win_back':
      if (!isWinBack(customer, now)) return { eligible: false, reason: 'audience' };
      break;
    case 'all':
    default:
      break;
  }

  if (subtotal !== undefined && subtotal < offer.minOrder)
    return { eligible: false, reason: 'min_order' };

  return { eligible: true };
}


/* -------------------------------- pricing -------------------------------- */

export type QuoteLine = {
  item: Pick<MenuItem, 'id' | 'name' | 'price' | 'isAvailable'>;
  quantity: number;
  note?: string | null;
  /** True for a line the offer added at no charge. */
  free?: boolean;
};

export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  taxableBase: number;
  tax: number;
  total: number;
  offerId: string | null;
  offerTitle: string | null;
};

/**
 * Pricing rules
 * -------------
 *  percent    discount = round(subtotal * value / 100)
 *  flat       discount = min(value, subtotal)
 *  free_item  the item joins the order at its listed price and the same
 *             amount is discounted, so the bill shows what was given away.
 *  Tax is charged on (subtotal - discount), never on the discount.
 */
export function quoteOrder({
  lines,
  offer,
  freeItem,
  taxPercent,
}: {
  lines: QuoteLine[];
  offer?: Offer | null;
  freeItem?: Pick<MenuItem, 'id' | 'name' | 'price' | 'isAvailable'> | null;
  taxPercent: number;
}): Quote {
  const working = [...lines];
  let subtotal = working.reduce((s, l) => s + l.item.price * l.quantity, 0);
  let discount = 0;

  if (offer) {
    if (offer.type === 'percent') {
      discount = Math.round((subtotal * offer.value) / 100);
    } else if (offer.type === 'flat') {
      discount = Math.min(offer.value, subtotal);
    } else if (offer.type === 'free_item' && freeItem) {
      const existing = working.find((l) => l.item.id === freeItem.id && !l.free);
      if (existing) {
        discount = freeItem.price;
      } else {
        working.push({ item: freeItem, quantity: 1, free: true });
        subtotal += freeItem.price;
        discount = freeItem.price;
      }
    }
  }

  discount = Math.min(discount, subtotal);
  const taxableBase = subtotal - discount;
  const tax = taxOn(taxableBase, taxPercent);

  return {
    lines: working,
    subtotal,
    discount,
    taxableBase,
    tax,
    total: taxableBase + tax,
    offerId: offer?.id ?? null,
    offerTitle: offer?.title ?? null,
  };
}

/** The shape the customer app receives for one offer. */
export type PublicOffer = {
  isPrize: boolean;
  id: string;
  title: string;
  description: string | null;
  type: OfferType;
  value: number;
  code: string | null;
  minOrder: number;
  audience: OfferAudience;
  endsAt: string | null;
  bannerUrl: string | null;
  eligible: boolean;
  reason?: Ineligible;
  personal: boolean;
  freeItemName?: string | null;
};

/**
 * Short human label for an offer card: "20% OFF", "₹100 OFF", "FREEBIE".
 *
 * The flat amount goes through `formatMoney`, which is the only thing that
 * knows where the decimal point belongs. Dividing by 100 inline, as this used
 * to, printed ₹100.5 for a ₹100.50 discount and ran the digits of a large one
 * together with no separator.
 */
export function offerBadge(
  offer: Pick<Offer, 'type' | 'value'>,
  currency = 'INR',
): string {
  if (offer.type === 'percent') return `${offer.value}% OFF`;
  if (offer.type === 'flat') return `${formatMoney(offer.value, currency)} OFF`;
  return 'FREEBIE';
}

export const AUDIENCE_LABELS: Record<Offer['audience'], string> = {
  all: 'Everyone',
  new: 'First-time guests',
  returning: 'Returning guests',
  birthday: 'Birthday week',
  win_back: `Not seen in ${WIN_BACK_DAYS}+ days`,
};

export function snapshotOffer({ id, title, type, value }: NonNullable<Bill['offerSnapshot']>) {
  return { id, title, type, value };
}

type OpenBill = Pick<Bill, 'offerSnapshot' | 'offerId' | 'subtotal' | 'discount'>;

export function hasBillOffer(bill?: OpenBill | null) {
  return !!bill && !!(bill.offerSnapshot || bill.offerId || bill.discount > 0);
}

/** A flat award is capped once per bill. A free dish is already in the subtotal. */
export function combinedPrice(
  bill: OpenBill,
  addition: { subtotal: number; discount: number },
  selected: Bill['offerSnapshot'],
  taxPercent: number,
) {
  const subtotal = bill.subtotal + addition.subtotal;
  const locked = hasBillOffer(bill);
  const terms = locked ? bill.offerSnapshot : selected;
  let discount = locked ? bill.discount : addition.discount;
  if (terms?.type === 'percent') discount = Math.round(subtotal * terms.value / 100);
  if (terms?.type === 'flat') discount = terms.value;
  discount = Math.min(subtotal, discount);
  const tax = taxOn(subtotal - discount, taxPercent);
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}
