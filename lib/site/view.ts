/**
 * The restaurant's live details, ready for the website renderer.
 *
 * The website document (lib/site/doc.ts) holds what an owner typed in the
 * builder. Everything the restaurant already keeps elsewhere - its menu and
 * prices, public offers, opening hours, address, phone, social links - is
 * read from here on every render instead, so a price change or new opening
 * hours show up on the website without anyone touching it.
 *
 * Pure: no database, no `headers()`, no React. lib/data/site.ts gathers the
 * rows and calls this.
 *
 * ---------------------------------------------------------------------------
 * Why there is no "Open now" badge
 * ---------------------------------------------------------------------------
 * Opening hours are stored as wall-clock strings with no timezone, and the
 * server runs in UTC, so "Open now" would be confidently wrong for hours at a
 * time. The hours are shown plainly instead, grouped the way a restaurant
 * writes them on its door.
 */
import type { MenuItem, Offer, OpeningHours, Restaurant } from '@/db/schema';
import { formatMoney } from '@/lib/money';
import { checkEligibility } from '@/lib/offers';
import { imageUrlProblem, normalizeLink } from '@/lib/safe-url';

export type SiteDish = {
  id: string;
  name: string;
  description: string | null;
  /** Already formatted in the restaurant's currency. */
  price: string;
  isVeg: boolean;
  imageUrl: string | null;
  tags: string[];
};

export type SiteLink = { key: string; label: string; url: string };

export type SiteData = {
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  year: number;
  /** Absolute URL of the guest ordering app: every "menu" button goes here. */
  menuUrl: string;
  siteUrl: string | null;
  menu: { name: string; items: SiteDish[] }[];
  offers: { title: string; description: string | null; code: string | null }[];
  hours: { label: string; value: string; closed: boolean; open?: string; close?: string }[];
  hoursSummary: { days: string; value: string }[];
  address: string | null;
  phone: string | null;
  /** `tel:` href, digits only. */
  phoneHref: string | null;
  email: string | null;
  /** Opens Google Maps at the address. */
  directionsUrl: string | null;
  socials: SiteLink[];
};

export type SiteInput = {
  restaurant: Restaurant;
  /** Active categories with their items, as lib/data/menu.ts returns them. */
  menu: { name: string; items: MenuItem[] }[];
  offers: Offer[];
  menuUrl: string;
  siteUrl?: string | null;
};

const DAYS: { key: keyof OpeningHours; label: string; short: string }[] = [
  { key: 'mon', label: 'Monday', short: 'Mon' },
  { key: 'tue', label: 'Tuesday', short: 'Tue' },
  { key: 'wed', label: 'Wednesday', short: 'Wed' },
  { key: 'thu', label: 'Thursday', short: 'Thu' },
  { key: 'fri', label: 'Friday', short: 'Fri' },
  { key: 'sat', label: 'Saturday', short: 'Sat' },
  { key: 'sun', label: 'Sunday', short: 'Sun' },
];

const SOCIAL_LABEL: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  zomato: 'Zomato',
  swiggy: 'Swiggy',
  x: 'X',
  twitter: 'X',
  youtube: 'YouTube',
  tripadvisor: 'Tripadvisor',
  google: 'Google',
};

const trim = (v: unknown): string | null => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s.length > 0 ? s : null;
};

const image = (value: unknown) => {
  const url = trim(value);
  return url && !imageUrlProblem(url) ? url : null;
};

/** "23:00" -> "11 pm" reads better on a website. */
function clock(value: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return value;
  const h = Number(m[1]);
  if (!Number.isFinite(h) || h > 24) return value;
  const suffix = h < 12 || h === 24 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m[2] === '00' ? `${h12} ${suffix}` : `${h12}:${m[2]} ${suffix}`;
}

const dayValue = (d: OpeningHours['mon'] | undefined): string =>
  !d || d.closed ? 'Closed' : `${clock(d.open)} – ${clock(d.close)}`;

/** Consecutive days with the same hours, as written on a door. */
function groupHours(hours: OpeningHours) {
  const out: { days: string; value: string }[] = [];
  let start = 0;
  const at = (i: number) => dayValue(hours[DAYS[i].key]);
  for (let i = 1; i <= DAYS.length; i += 1) {
    if (i < DAYS.length && at(i) === at(start)) continue;
    out.push({
      days: start === i - 1 ? DAYS[start].short : `${DAYS[start].short} – ${DAYS[i - 1].short}`,
      value: at(start),
    });
    start = i;
  }
  return out;
}

export function buildSiteData(input: SiteInput): SiteData {
  const r = input.restaurant;

  const menu = input.menu
    .map((s) => ({
      name: s.name,
      items: s.items.filter((i) => i.isAvailable).slice(0, 12).map((i): SiteDish => ({
        id: i.id,
        name: i.name,
        description: trim(i.description),
        price: formatMoney(i.price, r.currency),
        isVeg: i.isVeg,
        imageUrl: image(i.imageUrl),
        tags: i.tags ?? [],
      })),
    }))
    .filter((s) => s.items.length > 0)
    .slice(0, 6);

  // Only offers anyone walking past could use: a birthday or win-back offer is
  // aimed at one person, and a spent coupon would only disappoint.
  const offers = input.offers
    .filter((o) => o.audience === 'all' && !o.isPrize)
    .filter((offer) => checkEligibility({ offer }).eligible)
    .slice(0, 3)
    .map((o) => ({ title: o.title, description: trim(o.description), code: trim(o.code) }));

  const hours = r.hours
    ? DAYS.map((d) => {
        const row = r.hours?.[d.key];
        const closed = !row || row.closed;
        return { label: d.label, value: dayValue(row), closed, ...(closed ? {} : { open: row.open, close: row.close }) };
      })
    : [];

  const address = trim(r.address);
  const phone = trim(r.phone);
  const digits = phone?.replace(/[^\d+]/g, '');

  const socials = Object.entries(r.social ?? {}).flatMap(([key, value]): SiteLink[] => {
    const raw = trim(value);
    const result = raw && normalizeLink(raw);
    return key && key !== 'website' && result && 'url' in result
      ? [{ key, label: SOCIAL_LABEL[key] ?? key[0].toUpperCase() + key.slice(1), url: result.url }]
      : [];
  });

  return {
    name: r.name,
    tagline: trim(r.tagline),
    logoUrl: image(r.logoUrl),
    year: new Date().getFullYear(),
    menuUrl: input.menuUrl,
    siteUrl: input.siteUrl ?? null,
    menu,
    offers,
    hours,
    hoursSummary: r.hours ? groupHours(r.hours) : [],
    address,
    phone,
    phoneHref: digits && /^\+?\d+$/.test(digits) ? `tel:${digits}` : null,
    email: trim(r.email),
    directionsUrl: address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${address}`)}`
      : null,
    socials,
  };
}
