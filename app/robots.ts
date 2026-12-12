import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { readHost } from '@/lib/hostnames';
import { currentTenant } from '@/lib/data/tenant';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const host = h.get('host') ?? 'localhost:3000';
  const scheme = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https';
  const role = readHost(host);

  // An admin hostname has nothing a crawler should ever see.
  const adminOnly = role.kind === 'portal' || (role.kind === 'tenant' && role.surface === 'admin');
  const tenant = await currentTenant();
  if (adminOnly || tenant.kind !== 'found' || tenant.surface === 'admin') {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  // The public website has no cart or order pages to hide, and /site is the
  // internal path those pages are rewritten from - naming it here would be
  // publishing an address that answers 404.
  const siteHost = tenant.surface === 'site';

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: siteHost
          ? ['/admin', '/admin/', '/api/', '/site']
          : ['/admin', '/admin/', '/api/', '/cart', '/checkout', '/order/'],
      },
    ],
    sitemap: `${scheme}://${host}/sitemap.xml`,
  };
}
