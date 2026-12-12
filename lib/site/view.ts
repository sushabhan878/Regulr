/**
 * One render-ready view of a restaurant, shared by all ten website templates.
 *
 * The templates differ in design, not in data. Without this, each of the ten
 * would be re-deriving the same things - grouping opening hours, picking a
 * handful of dishes, deciding what to show when the owner has not written an
 * About paragraph - and they would drift apart in ten different ways. So every
 * decision about WHAT appears is made once, here, and each template decides
 * only how it looks.
 *
 * Pure: no database, no `headers()`, no React. lib/data/site.ts gathers the
 * rows and calls this.
 *
 * ---------------------------------------------------------------------------
 * Why there is no "Open now" badge
 * ---------------------------------------------------------------------------
 * Opening hours are stored as wall-clock strings with no timezone, and the
 * server runs in UTC. "Open now" would therefore be computed in the wrong
 * timezone and be confidently wrong for hours at a time - worse than absent,
 * because someone would drive over. The hours are shown plainly instead,
 * grouped the way a restaurant actually writes them on a door. If a timezone
 * column is added later this is the one place that needs to change.
 */
import type {
  MenuItem,
  Offer,
  OpeningHours,
  Restaurant,
  SiteContent,
} from '@/db/schema';
import { formatMoney } from '@/lib/money';
import { checkEligibility } from '@/lib/offers';
import { imageUrlProblem, mapEmbedProblem, normalizeLink } from '@/lib/safe-url';
import type { TemplateId } from './templates';

/* ------------------------------- the shape -------------------------------- */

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

export type SiteSection = { name: string; items: SiteDish[] };

export type SiteLink = { key: string; label: string; url: string };

export type SiteView = {
  template: TemplateId;

  /* identity */
  name: string;
  eyebrow: string | null;
  logoUrl: string | null;
  /** The restaurant's own accent, when they set one. Templates may use it. */
  accent: string | null;
  year: number;

  /* hero */
  headline: string;
  subline: string;
  heroImage: string | null;
  ctaLabel: string;
  /** Absolute URL of the guest ordering app. Every template's primary button. */
  menuUrl: string;
  siteUrl: string | null;
  bookingUrl: string | null;
  bookingLabel: string;
  menuTitle: string | null;
  galleryTitle: string | null;
  visitTitle: string | null;

  /* story */
  aboutTitle: string;
  aboutBody: string[];
  aboutImage: string | null;
  highlights: { title: string; body: string }[];
  quote: { text: string; by: string } | null;
  gallery: string[];

  /* the food */
  menu: SiteSection[];
  dishCount: number;
  vegCount: number;
  offers: { title: string; description: string | null; code: string | null }[];

  /* practical */
  hours: { label: string; value: string; closed: boolean; open?: string; close?: string }[];
  hoursSummary: { days: string; value: string }[];
  address: string | null;
  phone: string | null;
  /** `tel:` href, digits only. */
  phoneHref: string | null;
  email: string | null;
  mapEmbedUrl: string | null;
  /** Opens Google Maps at the address. Always present when there is an address. */
  directionsUrl: string | null;
  socials: SiteLink[];

  /** Which sections have enough to be worth rendering. */
  has: {
    about: boolean;
    highlights: boolean;
    gallery: boolean;
    menu: boolean;
    offers: boolean;
    hours: boolean;
    quote: boolean;
    map: boolean;
    contact: boolean;
    visit: boolean;
  };
};

/* --------------------------------- input ---------------------------------- */

export type SiteInput = {
  restaurant: Restaurant;
  /** Active categories with their items, as lib/data/menu.ts returns them. */
  menu: { name: string; items: MenuItem[] }[];
  offers: Offer[];
  /** Absolute URL of the guest app. */
  menuUrl: string;
  siteUrl?: string | null;
  template: TemplateId;
};

/* -------------------------------- building -------------------------------- */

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

/** How many dishes a template shows, and from how many parts of the menu. */
const MENU_SECTIONS = 3;
const MENU_ITEMS_PER_SECTION = 4;
const GALLERY_MAX = 8;

const trim = (v: unknown): string | null => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s.length > 0 ? s : null;
};

const image = (value: unknown) => {
  const url = trim(value);
  return url && !imageUrlProblem(url) ? url : null;
};

const link = (value: unknown) => {
  const url = trim(value);
  const result = url && normalizeLink(url);
  return result && 'url' in result ? result.url : null;
};

/** "11:00" -> "11:00"; "23:00" -> "11:00 pm" reads better on a brochure. */
function clock(value: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return value;
  const h = Number(m[1]);
  const min = m[2];
  if (!Number.isFinite(h) || h > 24) return value;
  const suffix = h < 12 || h === 24 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return min === '00' ? `${h12} ${suffix}` : `${h12}:${min} ${suffix}`;
}

const dayValue = (d: OpeningHours['mon'] | undefined): string =>
  !d ? 'Closed' : d.closed ? 'Closed' : `${clock(d.open)} – ${clock(d.close)}`;

/**
 * Group consecutive days that share the same hours, the way it would be
 * written on a door: "Mon – Fri  11 am – 11 pm".
 */
function groupHours(hours: OpeningHours | null) {
  if (!hours) return [];
  const out: { days: string; value: string }[] = [];
  let runStart = 0;

  const valueAt = (i: number) => dayValue(hours[DAYS[i].key]);

  for (let i = 1; i <= DAYS.length; i += 1) {
    if (i < DAYS.length && valueAt(i) === valueAt(runStart)) continue;
    const from = DAYS[runStart].short;
    const to = DAYS[i - 1].short;
    out.push({
      days: runStart === i - 1 ? from : `${from} – ${to}`,
      value: valueAt(runStart),
    });
    runStart = i;
  }
  return out;
}

export function buildSiteView(input: SiteInput): SiteView {
  const r = input.restaurant;
  const c: SiteContent = r.websiteContent ?? {};
  const name = trim(c.name) ?? r.name;
  const currency = r.currency;

  /* ------------------------------ the food ------------------------------ */

  const allItems = input.menu.flatMap((s) => s.items);
  const available = allItems.filter((i) => i.isAvailable);
  const dishCount = available.length;
  const vegCount = available.filter((i) => i.isVeg).length;

  const dish = (i: MenuItem): SiteDish => ({
    id: i.id,
    name: i.name,
    description: trim(i.description),
    price: formatMoney(i.price, currency),
    isVeg: i.isVeg,
    imageUrl: image(i.imageUrl),
    tags: i.tags ?? [],
  });

  const menu: SiteSection[] = input.menu
    .map((s) => ({
      name: s.name,
      items: s.items.filter((i) => i.isAvailable).slice(0, MENU_ITEMS_PER_SECTION).map(dish),
    }))
    .filter((s) => s.items.length > 0)
    .slice(0, MENU_SECTIONS);

  // Only offers anyone walking past could actually use. A birthday or
  // win-back offer is aimed at one person and has no business on a public
  // page, and a coupon with a spent usage limit would just disappoint.
  const offers = c.showOffers === false ? [] : input.offers
    .filter((o) => o.audience === 'all' && !o.isPrize)
    .filter((offer) => checkEligibility({ offer }).eligible)
    .slice(0, 3)
    .map((o) => ({
      title: o.title,
      description: trim(o.description),
      code: trim(o.code),
    }));

  /* ------------------------------ pictures ------------------------------ */

  // The owner's own gallery wins. With none, dish photos they have already
  // uploaded for the menu make a real gallery at no extra effort - which is
  // what stops a freshly picked template looking like a wireframe.
  const ownGallery = (c.gallery ?? []).map(image).filter((v): v is string => v !== null);
  const gallery = Array.from(new Set(
    ownGallery.length > 0
      ? ownGallery
      : available.map((i) => image(i.imageUrl)).filter((v): v is string => v !== null)
  )).slice(0, GALLERY_MAX);

  const heroImage = image(c.heroImageUrl) ?? image(r.coverUrl) ?? gallery[0] ?? null;
  const aboutImage = image(c.aboutImageUrl) ?? gallery[1] ?? gallery[0] ?? null;

  /* ------------------------------- words -------------------------------- */

  const headline = trim(c.headline) ?? name;
  const subline =
    trim(c.subline) ??
    trim(r.tagline) ??
    'Browse the menu and order from your table.';

  const aboutBody = (trim(c.aboutBody) ?? '').split(/\r?\n(?:\s*\r?\n)+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const highlights = (
    (c.highlights ?? [])
      .map((h) => ({ title: trim(h?.title) ?? '', body: trim(h?.body) ?? '' }))
      .filter((h) => h.title || h.body)
  );

  /* ----------------------------- practical ------------------------------ */

  const hours = r.hours && c.showVisit !== false ? DAYS.map((d) => {
    const row = r.hours?.[d.key];
    const closed = !row || row.closed;
    return {
      label: d.label,
      value: dayValue(row),
      closed,
      ...(closed ? {} : { open: row.open, close: row.close }),
    };
  }) : [];
  const hasHours = hours.length > 0;

  const address = c.showVisit === false ? null : trim(r.address);
  const phone = c.showVisit === false ? null : trim(r.phone);
  const email = c.showVisit === false ? null : trim(r.email);
  const map = c.showVisit === false ? null : trim(c.mapEmbedUrl);
  const mapEmbedUrl = map && !mapEmbedProblem(map) ? map : null;
  const social = r.social ?? {};

  const socials: SiteLink[] = c.showVisit === false ? [] : Object.entries(social)
    .flatMap(([key, value]) => {
      const url = link(value);
      return key && key !== 'website' && url
        ? [{ key, label: SOCIAL_LABEL[key] ?? key[0].toUpperCase() + key.slice(1), url }]
        : [];
    });

  const quote = c.showQuote === false ? null : trim(c.quote);
  const phoneNumber = phone?.replace(/[^\d+]/g, '');

  return {
    template: input.template,

    name,
    eyebrow: trim(c.eyebrow),
    logoUrl: image(c.logoUrl) ?? image(r.logoUrl),
    accent: /^#[0-9a-f]{6}$/i.test(c.accent ?? '') ? c.accent! : null,
    year: new Date().getFullYear(),

    headline,
    subline,
    heroImage,
    ctaLabel: trim(c.ctaLabel) ?? 'See the menu',
    menuUrl: input.menuUrl,
    siteUrl: input.siteUrl ?? null,
    bookingUrl: link(c.bookingUrl),
    bookingLabel: trim(c.bookingLabel) ?? 'Reserve a table',
    menuTitle: trim(c.menuTitle),
    galleryTitle: trim(c.galleryTitle),
    visitTitle: trim(c.visitTitle),

    aboutTitle: trim(c.aboutTitle) ?? 'Our story',
    aboutBody,
    aboutImage,
    highlights: highlights.slice(0, 4),
    quote: quote ? { text: quote, by: trim(c.quoteBy) ?? '' } : null,
    gallery,

    menu: c.showMenu === false ? [] : menu,
    dishCount,
    vegCount,
    offers,

    hours,
    hoursSummary: hasHours ? groupHours(r.hours ?? null) : [],
    address,
    phone,
    phoneHref: phoneNumber && /^\+?\d+$/.test(phoneNumber) ? `tel:${phoneNumber}` : null,
    email,
    mapEmbedUrl,
    directionsUrl: address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${name} ${address}`,
        )}`
      : null,
    socials,

    has: {
      about: c.showAbout !== false && (aboutBody.length > 0 || Boolean(image(c.aboutImageUrl))),
      highlights: c.showHighlights !== false && highlights.length > 0,
      gallery: c.showGallery !== false && gallery.length > 0,
      menu: c.showMenu !== false && menu.length > 0,
      offers: offers.length > 0,
      hours: hasHours,
      quote: quote !== null,
      map: Boolean(mapEmbedUrl),
      contact: Boolean(address || phone || email),
      visit: Boolean(hasHours || address || phone || email || mapEmbedUrl || socials.length),
    },
  };
}
