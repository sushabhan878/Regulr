/**
 * The website builder, full screen (outside the dashboard's sidebar layout).
 *
 * With nothing built yet there is nothing to edit, so it sends the owner to
 * the template gallery first.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Builder } from '@/components/admin/builder/builder';
import { adminPageContext, canEdit } from '@/lib/auth';
import { docRevision, draftDoc, freshRestaurant, hasDesign, loadSiteData, publishedDoc } from '@/lib/data/site';
import { siteUrls } from '@/lib/data/urls';
import { presetTheme } from '@/lib/site/presets';
import { TEMPLATES } from '@/lib/site/templates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website builder' };

export default async function WebsiteBuilderPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin');

  const fresh = (await freshRestaurant(restaurant.id)) ?? restaurant;
  const doc = hasDesign(fresh) ? draftDoc(fresh) : null;
  if (!doc) redirect('/admin/website/templates');

  const live = fresh.websiteMode === 'hosted' ? publishedDoc(fresh) : null;
  const [data, urls] = await Promise.all([
    loadSiteData(fresh),
    siteUrls({ restaurantId: fresh.id, slug: fresh.slug }),
  ]);

  return (
    <Builder
      initial={{ doc, revision: docRevision(doc), publishedRevision: live ? docRevision(live) : null }}
      data={data}
      cover={fresh.coverUrl}
      siteUrl={urls.site}
      restaurantName={fresh.name}
      palettes={TEMPLATES.map((t) => ({ name: t.name, palette: presetTheme(t.id).palette }))}
    />
  );
}
