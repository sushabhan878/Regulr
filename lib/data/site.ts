/**
 * Gather everything one website template needs, in one place.
 *
 * The site surface is the restaurant's public page - the one people find
 * before they have ever sat down. Its whole job is to funnel them to the
 * ordering app, so `menuUrl` is resolved the same way a printed QR code is:
 * the owner's own domain when they have connected one, the platform address
 * otherwise. See lib/data/urls.ts for why that matters.
 */
import { createHash } from 'node:crypto';
import { cache } from 'react';
import type { Metadata } from 'next';
import type { Restaurant, SiteContent } from '@/db/schema';
import { normalizeLink } from '@/lib/safe-url';
import { buildSiteView, type SiteView } from '@/lib/site/view';
import { templateId, type TemplateId } from '@/lib/site/templates';
import { getMenu } from './menu';
import { getActiveOffers } from './offers';
import { siteUrls } from './urls';

/** What the site surface should do for this restaurant. */
export type WebsiteResolution =
  /** Serve a template. */
  | { kind: 'hosted'; view: SiteView }
  /** They have their own site; the surface sends people there. */
  | { kind: 'external'; url: string }
  /** Nothing set up. The surface answers 404. */
  | { kind: 'none' };

/**
 * Build the view for a restaurant, optionally forcing a template.
 *
 * The override is what the dashboard's preview uses: it renders a template the
 * owner has not chosen yet against their real data, which is the only way a
 * gallery of ten is worth anything.
 */
export const loadSiteView = cache(async function loadSiteView(
  restaurant: Restaurant,
  override?: TemplateId,
  draft?: SiteContent,
): Promise<SiteView> {
  const [menu, offers, urls] = await Promise.all([
    getMenu(restaurant.id),
    getActiveOffers(restaurant.id),
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
  ]);

  return buildSiteView({
    restaurant: draft ? { ...restaurant, websiteContent: draft } : restaurant,
    menu: menu.map((c) => ({ name: c.name, items: c.items })),
    offers,
    menuUrl: urls.menu,
    siteUrl: urls.site,
    template: override ?? templateId(restaurant.websiteTemplate),
  });
});

/**
 * The external URL, normalised.
 *
 * `websiteUrl` is the column the dashboard writes, but `social.website` has
 * been collecting the same thing since before this feature existed, so it is
 * honoured as a fallback rather than silently ignored. A bare `example.com`
 * becomes `https://example.com`: a link without a scheme resolves against our
 * own origin and 404s, which looks like our bug rather than a typo.
 */
export function externalWebsite(restaurant: Restaurant): string | null {
  const result = normalizeLink(restaurant.websiteUrl ?? restaurant.social?.website ?? '');
  return 'url' in result ? result.url : null;
}

/** A profile or menu edit does not invalidate a website editor session. */
export function siteRevision(restaurant: Restaurant): string {
  return createHash('sha256').update(JSON.stringify([
    restaurant.websiteMode,
    restaurant.websiteTemplate,
    restaurant.websiteContent,
  ])).digest('hex');
}

export async function websiteMetadata(restaurant: Restaurant): Promise<Metadata> {
  if (restaurant.websiteMode !== 'hosted') return { robots: { index: false } };
  const c = restaurant.websiteContent ?? {};
  const view = await loadSiteView(restaurant);
  const title = c.seoTitle?.trim() || view.name;
  const description = c.seoDescription?.trim() || view.subline;
  const url = view.siteUrl ?? undefined;
  const images = view.heroImage ? [view.heroImage] : undefined;

  return {
    title: { absolute: title },
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { type: 'website', title, description, url, images },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images },
  };
}

export async function resolveWebsite(
  restaurant: Restaurant,
): Promise<WebsiteResolution> {
  if (restaurant.websiteMode === 'hosted') {
    return { kind: 'hosted', view: await loadSiteView(restaurant) };
  }
  if (restaurant.websiteMode === 'external') {
    const url = externalWebsite(restaurant);
    return url ? { kind: 'external', url } : { kind: 'none' };
  }
  return { kind: 'none' };
}
