import { notFound, redirect } from 'next/navigation';
import type { Restaurant } from '@/db/schema';
import { resolveWebsite } from '@/lib/data/site';
import { SiteTemplate } from './registry';

export async function PublishedWebsite({ restaurant }: { restaurant: Restaurant }) {
  const website = await resolveWebsite(restaurant);
  if (website.kind === 'external') redirect(website.url);
  if (website.kind === 'none') notFound();
  return <SiteTemplate view={website.view} />;
}
