/**
 * Small pieces the website sections share: picture sizing, icons and the
 * structured data a restaurant page should carry. No hooks and no 'use client',
 * so they render on the server for the public site and in the browser inside
 * the builder alike.
 */
import type { SiteDoc } from '@/lib/site/doc';
import type { SiteData } from '@/lib/site/view';
import { cdnImage } from '@/lib/images';

/** Ask the image host for a picture about as wide as it will be drawn. */
export function sized(url: string, width: number): string {
  if (url.startsWith('https://images.unsplash.com/')) {
    try {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('fit', 'crop');
      if (!u.searchParams.has('q')) u.searchParams.set('q', '75');
      return u.toString();
    } catch {
      return url;
    }
  }
  return cdnImage(url, width);
}

const PATHS: Record<string, React.ReactNode> = {
  leaf: <path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7" />,
  flame: <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  utensils: <path d="M7 3v8m-2.5-8v5a2.5 2.5 0 0 0 5 0V3M7 11v10M16.5 21V3c-2 1-3.5 3.5-3.5 7 0 2 1 3 3.5 3" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  wine: <path d="M8 3h8l-.5 5a3.5 3.5 0 0 1-7 0zM12 11.5V20m-3.5 0h7" />,
  coffee: <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3c0 1.5 1 1.5 1 3M12.5 3c0 1.5 1 1.5 1 3" />,
  spark: <path d="M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6" />,
  fish: <path d="M3 12c3-4 7-5.5 11-4 2 .8 3.5 2.2 4.5 4-1 1.8-2.5 3.2-4.5 4-4 1.5-8 0-11-4zm15.5 0L21 9.5v5zM9.5 11v.01" />,
  chef: <path d="M7 14v6h10v-6M7 14a4 4 0 0 1-.5-7.9A5 5 0 0 1 12 3a5 5 0 0 1 5.5 3.1A4 4 0 0 1 17 14M7 17h10" />,
  pin: <><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  phone: <path d="M6.5 3.5 9 4l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5.5 2.5c0 1-1 2-2 2C10 19.5 4.5 14 3.5 5.5c0-1 1-2 2-2z" />,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

export function SiteIcon({ name, size = 22, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {PATHS[name] ?? PATHS.star}
    </svg>
  );
}

/**
 * schema.org Restaurant, as JSON-LD: what decides whether the hours and phone
 * number show up in a Google result. Built from the same data the page shows.
 */
export function StructuredData({ doc, data }: { doc: SiteDoc; data: SiteData }) {
  const open = data.hours.filter((h) => !h.closed);
  const json: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: doc.brand.name || data.name,
    ...(data.tagline ? { description: data.tagline } : {}),
    ...(data.siteUrl ? { url: data.siteUrl } : {}),
    hasMenu: data.menuUrl,
    ...(doc.brand.logo || data.logoUrl ? { logo: doc.brand.logo || data.logoUrl } : {}),
    ...(data.phone ? { telephone: data.phone } : {}),
    ...(data.email ? { email: data.email } : {}),
    ...(data.address ? { address: { '@type': 'PostalAddress', streetAddress: data.address } } : {}),
    ...(open.length ? {
      openingHoursSpecification: open.map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: `https://schema.org/${h.label}`,
        opens: h.open,
        closes: h.close,
      })),
    } : {}),
    ...(data.socials.length ? { sameAs: data.socials.map((s) => s.url) } : {}),
  };
  // Every `<` leaves as <, so a restaurant name cannot close this tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }} />;
}
