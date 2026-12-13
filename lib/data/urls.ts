/**
 * The absolute addresses of one restaurant's two sites.
 *
 * This matters more than it looks: a table's QR code is printed, stuck to the
 * table and then scanned for years. It has to carry the address the guest
 * should land on, which is the restaurant's own domain when they have
 * connected one and the platform address otherwise - never
 * `NEXT_PUBLIC_APP_URL`, which is one value for the whole deployment and was
 * only ever right while this served a single restaurant.
 */
import { platformDomain, platformHost, portalHost } from '@/lib/hostnames';
import { primaryHost } from './domains';

export type SiteUrls = {
  /** Where guests go. QR codes point here. */
  menu: string;
  /** Where the owner signs in. */
  admin: string;
  /** The public website address, when this restaurant has a routable surface. */
  site: string | null;
  /** True when the menu address is the owner's own domain. */
  menuIsCustom: boolean;
  adminIsCustom: boolean;
  siteIsCustom: boolean;
};

const scheme = () =>
  process.env.NODE_ENV === 'production' ? 'https://' : 'http://';

/**
 * In development there is no PLATFORM_DOMAIN and one origin serves both sites,
 * so fall back to whatever the dashboard is being viewed on.
 */
function devBase(): string {
  return singleRestaurantOrigin().replace(/\/$/, '');
}

export const singleRestaurantOrigin = () =>
  process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function siteUrls(input: {
  restaurantId: string;
  slug: string;
}): Promise<SiteUrls> {
  const [customMenu, customAdmin, customSite] = await Promise.all([
    primaryHost(input.restaurantId, 'menu'),
    primaryHost(input.restaurantId, 'admin'),
    primaryHost(input.restaurantId, 'site'),
  ]);

  const menuPlatform = platformHost(input.slug, 'menu');
  const adminPlatform = platformHost(input.slug, 'admin');
  const sitePlatform = platformHost(input.slug, 'site');

  const menuHost = customMenu ?? menuPlatform;
  const adminHost = customAdmin ?? adminPlatform ?? portalHost();
  const siteHost = customSite ?? sitePlatform;

  return {
    menu: menuHost ? `${scheme()}${menuHost}` : devBase(),
    admin: adminHost ? `${scheme()}${adminHost}` : `${devBase()}/admin`,
    site: siteHost ? `${scheme()}${siteHost}`
      : !platformDomain() && input.slug === (process.env.RESTAURANT_SLUG || 'demo')
        ? `${devBase()}/site`
        : null,
    menuIsCustom: customMenu !== null,
    adminIsCustom: customAdmin !== null,
    siteIsCustom: customSite !== null,
  };
}

/** The URL a table's QR code encodes. */
export const tableUrl = (menuBase: string, qrToken: string) =>
  `${menuBase}/?table=${qrToken}`;

/**
 * A restaurant's dashboard on the platform's own address, with no database
 * read: for a restaurant created a moment ago, which has no custom domain yet.
 */
export function platformAdminUrl(slug: string): string {
  const host = platformHost(slug, 'admin');
  return host ? `${scheme()}${host}` : `${devBase()}/admin`;
}
