import { AccountCard } from '@/components/admin/account-card';
import { DomainsCard } from '@/components/admin/domains-card';
import { PageTitle } from '@/components/admin/page-title';
import { ProfileForm } from '@/components/admin/profile-form';
import { WebsiteCard } from '@/components/admin/website-card';
import { adminPageContext, canEdit } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function ProfileAdminPage() {
  const { restaurant, session } = await adminPageContext();
  const editable = canEdit(session);
  const urls = editable ? await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }) : null;
  return (
    <>
      <PageTitle
        title="Profile"
        subtitle="Your account, the team, your web addresses, your website and the restaurant's details"
      />
      {/* Your own login first: the restaurant settings below belong to the
          business, these belong to the person signed in. */}
      <div className="max-w-3xl space-y-6 p-4 pb-0 sm:p-6 sm:pb-0">
        <AccountCard accountName={session.name ?? null} />
        <DomainsCard />
        {urls && <WebsiteCard current={{
          mode: restaurant.websiteMode,
          url: restaurant.websiteUrl ?? restaurant.social?.website ?? '',
        }} siteUrl={urls.site} />}
      </div>
      <ProfileForm restaurant={restaurant} />
    </>
  );
}
