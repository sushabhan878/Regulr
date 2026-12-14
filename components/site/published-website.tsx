import { notFound, redirect } from 'next/navigation';
import type { Restaurant } from '@/db/schema';
import { resolveWebsite } from '@/lib/data/site';
import { SitePage } from './site-page';

export async function PublishedWebsite({ restaurant }: { restaurant: Restaurant }) {
  const website = await resolveWebsite(restaurant);
  if (website.kind === 'external') redirect(website.url);
  if (website.kind === 'none') notFound();
  return <SitePage doc={website.doc} data={website.data} />;
}
