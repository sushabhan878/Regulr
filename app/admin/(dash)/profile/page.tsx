import { redirect } from 'next/navigation';
import { BillingCard } from '@/components/admin/billing-card';
import { AccountCard } from '@/components/admin/account-card';
import { DomainsCard } from '@/components/admin/domains-card';
import { PageTitle } from '@/components/admin/page-title';
import { ProfileForm } from '@/components/admin/profile-form';
import { WebsiteCard } from '@/components/admin/website-card';
import { adminPageContext, canEdit, isOwner } from '@/lib/auth';
import { hasDesign } from '@/lib/data/site';
import { siteUrls } from '@/lib/data/urls';

export const dynamic = 'force-dynamic';

export default async function ProfileAdminPage() {
  const { restaurant, session } = await adminPageContext();
  if (session.role === 'staff') redirect('/admin/orders');
  if (!isOwner(session)) redirect('/admin');
  const editable = canEdit(session);
  const urls = editable ? await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }) : null;
  return (
    <>
      <PageTitle
        title="Profile"
        subtitle="Your account, the team, your web addresses, your website and the restaurant's details"
      />
      {/*
        One grid for the whole page, two columns on wide screens so the
        dashboard uses its width instead of a narrow strip down the left.
        The cards render their sections straight into it:
          Your account | Team
          Web addresses (full width - three addresses side by side)
          Website      (full width - three choices side by side)
          Restaurant   | Opening hours
          Billing      | Links
        Your own login comes first: it belongs to the person signed in, the
        rest to the business.
      */}
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid max-w-[1600px] gap-6 p-4 sm:p-6 xl:grid-cols-2">
        {session.role === 'owner' && !session.platform && <BillingCard restaurant={restaurant.id} />}
        <AccountCard accountName={session.name ?? null} />
        <div className="min-w-0 xl:col-span-2">
          <DomainsCard />
        </div>
        {urls && (
          <div className="min-w-0 xl:col-span-2">
            <WebsiteCard
              current={{
                mode: restaurant.websiteMode,
                url: restaurant.websiteUrl ?? restaurant.social?.website ?? '',
              }}
              siteUrl={urls.site}
              built={hasDesign(restaurant)}
            />
          </div>
        )}
        <ProfileForm restaurant={restaurant} />
        </div>
      </div>
    </>
  );
}
