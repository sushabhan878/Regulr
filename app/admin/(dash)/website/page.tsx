import { redirect } from 'next/navigation';
import { WebsiteEditor } from '@/components/admin/website-editor';
import { adminPageContext, canEdit } from '@/lib/auth';
import { siteRevision } from '@/lib/data/site';
import { siteUrls } from '@/lib/data/urls';
import { isTemplateId, templateId } from '@/lib/site/templates';

export default async function WebsiteEditorPage({ searchParams }: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session) || restaurant.websiteMode !== 'hosted') redirect('/admin/profile#website');

  const [urls, query] = await Promise.all([
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
    searchParams,
  ]);
  return (
    <WebsiteEditor
      restaurantName={restaurant.name}
      draftScope={`${restaurant.id}:${session.sub}`}
      siteUrl={urls.site}
      initial={{
        revision: siteRevision(restaurant),
        template: templateId(restaurant.websiteTemplate),
        content: restaurant.websiteContent ?? {},
      }}
      selected={isTemplateId(query.template) ? query.template : undefined}
    />
  );
}
