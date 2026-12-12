import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { siteUrls } from '@/lib/data/urls';
import { currentTenant } from '@/lib/data/tenant';

export const dynamic = 'force-dynamic';

/**
 * Built from the hostname being asked, not from one deployment-wide URL: every
 * restaurant has its own menu address and each should describe itself.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tenant = await currentTenant();
  if (tenant.kind !== 'found' || tenant.surface === 'admin') return [];
  const { restaurant } = tenant;
  const urls = await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug });
  const site = restaurant.websiteMode === 'hosted' && urls.site
    ? [{ url: urls.site, lastModified: restaurant.updatedAt }]
    : [];
  if (tenant.surface === 'site') return site;

  const h = await headers();
  const host = h.get('host') ?? 'localhost:3000';
  const scheme = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https';
  const base = `${scheme}://${host}`;
  const now = new Date();

  return [
    { url: base, lastModified: now, priority: 1 },
    { url: `${base}/offers`, lastModified: now, priority: 0.8 },
    { url: `${base}/games`, lastModified: now, priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, priority: 0.3 },
    ...site.filter(({ url }) => new URL(url).origin === base),
  ];
}
