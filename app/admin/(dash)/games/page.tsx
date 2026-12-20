import { redirect } from 'next/navigation';
import { GamesForm } from '@/components/admin/games-form';
import { PageTitle } from '@/components/admin/page-title';
import { getPrizeOffers } from '@/lib/data/offers';
import { gamesConfig } from '@/lib/data/restaurant';
import { adminPageContext, canEdit } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function GamesAdminPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin/orders');
  const [prizeOffers, urls] = await Promise.all([
    getPrizeOffers(restaurant.id),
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
