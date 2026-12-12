import { AppearanceForm } from '@/components/admin/appearance-form';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AppearanceAdminPage() {
  const { restaurant } = await adminPageContext();
  return (
    <>
      <PageTitle
        title="Appearance"
        subtitle="Theme, accent colour, logo and cover image for the guest app"
      />
      <AppearanceForm
        restaurantName={restaurant.name}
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
