import type { Metadata } from 'next';
import { GameGrid } from '@/components/games/game-grid';
import { gamesConfig, requireRestaurant } from '@/lib/data/restaurant';

// Every guest screen depends on the table cookie and the guest session,
// so it is rendered per request. The menu, offers and restaurant reads
// underneath are still cached and tag-revalidated.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Play Games' };

export default async function GamesPage() {
  const restaurant = await requireRestaurant();
  const config = gamesConfig(restaurant);

  return (
    <GameGrid
      enabled={config.enabled}
      spinEnabled={config.spin.enabled && config.spin.prizes.length >= 2}
    />
  );
}
