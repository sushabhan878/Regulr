import type { MetadataRoute } from 'next';
import { getRestaurant } from '@/lib/data/restaurant';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const r = await getRestaurant().catch(() => null);
  const dark = r?.theme === 'modern_dark';
  return {
    name: r?.name ?? 'Restaurant Menu',
    short_name: r?.name?.split(' ')[0] ?? 'Menu',
    description: r?.tagline ?? 'Order from your table.',
    start_url: '/',
    display: 'standalone',
    background_color: dark ? '#0b0b0f' : '#faf5ec',
    theme_color: dark ? '#0b0b0f' : '#faf5ec',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
