import { handler, notFound, ok } from '@/lib/api';
import { getRestaurant, gamesConfig } from '@/lib/data/restaurant';
import { externalWebsite } from '@/lib/data/site';
import { siteUrls } from '@/lib/data/urls';
import { hostServesSurface } from '@/lib/data/tenant';

export const GET = handler(async () => {
  if (!(await hostServesSurface('menu'))) return notFound();
  const r = await getRestaurant();
  if (!r) return notFound('This deployment has no restaurant configured yet.');
  const social = { ...r.social };
  const website = r.websiteMode === 'hosted'
    ? (await siteUrls({ restaurantId: r.id, slug: r.slug })).site
    : r.websiteMode === 'external' ? externalWebsite(r) : null;
  if (website) social.website = website;
  else delete social.website;
  return ok({
    name: r.name,
    tagline: r.tagline,
    phone: r.phone,
    email: r.email,
    address: r.address,
    hours: r.hours,
    social,
    currency: r.currency,
    taxPercent: r.taxPercent,
    logoUrl: r.logoUrl,
    coverUrl: r.coverUrl,
    theme: r.theme,
    accentColor: r.accentColor,
    games: gamesConfig(r),
  });
});
