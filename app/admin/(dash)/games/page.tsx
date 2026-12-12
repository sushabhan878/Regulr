import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { offers } from '@/db/schema';
import { GamesForm } from '@/components/admin/games-form';
import { PageTitle } from '@/components/admin/page-title';
import { gamesConfig } from '@/lib/data/restaurant';
import { adminPageContext } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function GamesAdminPage() {
  const { restaurant } = await adminPageContext();
  const [prizeOffers, urls] = await Promise.all([
    db
    .select({ id: offers.id, title: offers.title, code: offers.code })
    .from(offers)
    .where(and(eq(offers.restaurantId, restaurant.id), eq(offers.isPrize, true)))
    .orderBy(asc(offers.title)),
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
  ]);

  return (
    <>
      <PageTitle
        title="Games"
        subtitle="Which games guests can play, and what the wheel gives away"
      />
      <GamesForm
        initial={gamesConfig(restaurant)}
        prizeOffers={prizeOffers}
        previewUrl={`${urls.menu}/games`}
      />
    </>
  );
}
