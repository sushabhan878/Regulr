/**
 * A template, rendered with this restaurant's real data.
 *
 * The point of the whole gallery. A name and a colour swatch cannot tell an
 * owner whether their dishes, their photographs and their opening hours look
 * right in a given layout, and a stock screenshot of somebody else's
 * restaurant is worse than nothing - so each of the ten is previewed with
 * exactly what the live site would show.
 *
 * Outside the (dash) group, so it renders full-bleed with no sidebar.
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PreviewBar } from '@/components/admin/preview-bar';
import { WebsitePreview } from '@/components/admin/website-preview';
import { SiteTemplate } from '@/components/site/registry';
import { adminPageContext, canEdit } from '@/lib/auth';
import { loadSiteView } from '@/lib/data/site';
import { isTemplateId, templateId, templateMeta } from '@/lib/site/templates';

export const dynamic = 'force-dynamic';

// A preview is the owner's own working copy of a page that may not be live.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function TemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { template } = await params;
  if (!isTemplateId(template)) notFound();

  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) notFound();
  const view = await loadSiteView(restaurant, template);
  const meta = templateMeta(template);
  const enabled = restaurant.websiteMode === 'hosted';
  if ((await searchParams).embed === '1' && enabled) return <WebsitePreview initial={view} />;

  return (
    <>
      {/* Room for the bar, so the template's footer is never underneath it. */}
      <div className="pb-20">
        <SiteTemplate view={view} />
      </div>
      <PreviewBar
        template={template}
        name={meta.name}
        enabled={enabled}
        isCurrent={enabled && templateId(restaurant.websiteTemplate) === template}
      />
    </>
  );
}
