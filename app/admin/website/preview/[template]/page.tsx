/**
 * A full-page preview, outside the builder.
 *
 *   /admin/website/preview/<template>   a template, with this restaurant's
 *                                       real menu, hours and photos
 *   /admin/website/preview/draft        the builder's saved working copy
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TemplateBar } from '@/components/admin/builder/template-bar';
import { SitePage } from '@/components/site/site-page';
import { adminPageContext, canEdit } from '@/lib/auth';
import { basicsOf, draftDoc, freshRestaurant, hasDesign, loadSiteData } from '@/lib/data/site';
import { buildTemplateDoc } from '@/lib/site/presets';
import { isTemplateId, templateMeta } from '@/lib/site/templates';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website preview', robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ template: string }> }) {
  const { template } = await params;
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) notFound();

  if (template === 'draft') {
    const fresh = (await freshRestaurant(restaurant.id)) ?? restaurant;
    const doc = draftDoc(fresh);
    if (!doc) notFound();
    return <SitePage doc={doc} data={await loadSiteData(fresh)} />;
  }

  if (!isTemplateId(template)) notFound();
  const fresh = (await freshRestaurant(restaurant.id)) ?? restaurant;
  const doc = buildTemplateDoc(template, basicsOf(fresh));
  return (
    <>
      <div className="pb-24"><SitePage doc={doc} data={await loadSiteData(fresh)} /></div>
      <TemplateBar id={template} name={templateMeta(template).name} hasDesign={hasDesign(fresh)} />
    </>
  );
}
