/**
 * Everything the public website and the website builder read.
 *
 * The site surface is the restaurant's public page - the one people find
 * before they have ever sat down. Its main job is to send them to the ordering
 * app, so `menuUrl` is resolved the same way a printed QR code is: the
 * owner's own domain when they have connected one, the platform address
 * otherwise. See lib/data/urls.ts for why that matters.
 */
import { createHash } from 'node:crypto';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import { db } from '@/db';
import { restaurants, type Restaurant } from '@/db/schema';
import { normalizeLink } from '@/lib/safe-url';
import { str, type SiteDoc } from '@/lib/site/doc';
import { legacyToDoc } from '@/lib/site/legacy';
import type { Basics } from '@/lib/site/presets';
import { buildSiteData, type SiteData } from '@/lib/site/view';
import { getMenu } from './menu';
import { getActiveOffers } from './offers';
import { siteUrls } from './urls';

export type WebsiteResolution =
  | { kind: 'hosted'; doc: SiteDoc; data: SiteData }
  | { kind: 'external'; url: string }
  | { kind: 'none' };

export const basicsOf = (r: Restaurant): Basics => ({ name: r.name, tagline: r.tagline, coverUrl: r.coverUrl });

/** The restaurant's live menu, offers, hours and contact details. */
export const loadSiteData = cache(async function loadSiteData(restaurant: Restaurant): Promise<SiteData> {
  const [menu, offers, urls] = await Promise.all([
    getMenu(restaurant.id),
    getActiveOffers(restaurant.id),
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
  ]);
  return buildSiteData({
    restaurant,
    menu: menu.map((c) => ({ name: c.name, items: c.items })),
    offers,
    menuUrl: urls.menu,
    siteUrl: urls.site,
  });
});

/**
 * The published document. A site saved by the old editor, before the builder
 * existed, is converted on the fly so it keeps working untouched.
 */
export function publishedDoc(restaurant: Restaurant): SiteDoc | null {
  if (restaurant.websiteDoc) return restaurant.websiteDoc;
  // A restaurant switched to a hosted website before picking a template has
  // always been served the default one; keep serving it.
  if (restaurant.websiteTemplate || restaurant.websiteContent || restaurant.websiteMode === 'hosted') {
    return legacyToDoc(restaurant.websiteTemplate, restaurant.websiteContent, basicsOf(restaurant));
  }
  return null;
}

/** True once the owner has chosen a template or edited their site. */
export const hasDesign = (r: Restaurant): boolean =>
  Boolean(r.websiteDoc || r.websiteDraft || r.websiteTemplate || r.websiteContent);

/** What the builder opens: the working copy, else what is live. */
export const draftDoc = (restaurant: Restaurant): SiteDoc | null =>
  restaurant.websiteDraft ?? publishedDoc(restaurant);

/**
 * The restaurant row straight from the database, skipping the cache.
 *
 * The builder autosaves every few seconds. Reading its draft through the
 * cached restaurant would either show a stale copy or mean flushing the cache
 * shared by every restaurant's public pages on each keystroke; the draft is
 * never shown publicly, so it is read fresh instead and only publishing
 * touches the cache.
 */
export async function freshRestaurant(id: string): Promise<Restaurant | null> {
  return (await db.query.restaurants.findFirst({ where: eq(restaurants.id, id) })) ?? null;
}

/** JSON with every object's keys sorted, so equal pages always hash the same. */
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
};

/**
 * Changes whenever the stored draft does; the builder sends it back on save.
 * Postgres jsonb keeps keys in its own order, so the hash ignores key order -
 * otherwise a page read back from the database would never match itself.
 */
export const docRevision = (doc: SiteDoc | null): string =>
  createHash('sha256').update(canonical(doc)).digest('hex').slice(0, 24);

/**
 * The external URL, normalised. `social.website` was collecting the same thing
 * before this feature existed, so it is honoured as a fallback.
 */
export function externalWebsite(restaurant: Restaurant): string | null {
  const result = normalizeLink(restaurant.websiteUrl ?? restaurant.social?.website ?? '');
  return 'url' in result ? result.url : null;
}

export async function resolveWebsite(restaurant: Restaurant): Promise<WebsiteResolution> {
  if (restaurant.websiteMode === 'hosted') {
    const doc = publishedDoc(restaurant);
    return doc ? { kind: 'hosted', doc, data: await loadSiteData(restaurant) } : { kind: 'none' };
  }
  if (restaurant.websiteMode === 'external') {
    const url = externalWebsite(restaurant);
    return url ? { kind: 'external', url } : { kind: 'none' };
  }
  return { kind: 'none' };
}

export async function websiteMetadata(restaurant: Restaurant): Promise<Metadata> {
  const doc = restaurant.websiteMode === 'hosted' ? publishedDoc(restaurant) : null;
  if (!doc) return { robots: { index: false } };
  const data = await loadSiteData(restaurant);
  const hero = doc.sections.find((s) => s.type === 'hero' && !s.hidden);
  const name = doc.brand.name || data.name;
  const title = doc.seo.title || name;
  const description = doc.seo.description || str(hero?.props.text) || data.tagline || `${name} - menu, hours and online ordering.`;
  const image = str(hero?.props.image);
  const images = image ? [image] : undefined;
  const url = data.siteUrl ?? undefined;

  return {
    title: { absolute: title },
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { type: 'website', title, description, url, images },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images },
  };
}
