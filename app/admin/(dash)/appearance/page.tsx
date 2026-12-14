import { AppearanceForm } from '@/components/admin/appearance-form';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function AppearanceAdminPage() {
  const { restaurant } = await adminPageContext();
  const urls = await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug });
  return (
    <>
      <PageTitle
        title="Appearance"
        subtitle="Theme, accent colour, logo and cover image for the guest app"
      />
      <AppearanceForm
        previewUrl={urls.menu}
        initial={{
          theme: restaurant.theme,
          accentColor: restaurant.accentColor,
          logoUrl: restaurant.logoUrl,
          coverUrl: restaurant.coverUrl,
        }}
      />
    </>
  );
}
