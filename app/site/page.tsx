import { PublishedWebsite } from '@/components/site/published-website';
import { requireRestaurant } from '@/lib/data/restaurant';
import { websiteMetadata } from '@/lib/data/site';

export async function generateMetadata() {
  return websiteMetadata(await requireRestaurant());
}

export default async function SitePage() {
  return <PublishedWebsite restaurant={await requireRestaurant()} />;
}
