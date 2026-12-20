import type { Metadata } from 'next';
import { AppHeader } from '@/components/customer/app-header';
import { OffersList } from '@/components/customer/offers-list';
import { getActiveTable, getDeviceId, getGuest } from '@/lib/data/guest';
import { getOffersForGuest } from '@/lib/data/offers';
import { requireRestaurant } from '@/lib/data/restaurant';

export const metadata: Metadata = { title: 'Offers' };
export const dynamic = 'force-dynamic';

export default async function OffersPage() {
  const restaurant = await requireRestaurant();
  const [guest, table, deviceId] = await Promise.all([
    getGuest(restaurant.id),
    getActiveTable(restaurant.id),
    getDeviceId(),
  ]);
  const offers = await getOffersForGuest(restaurant.id, guest, deviceId);

  return (
    <>
      <AppHeader restaurant={restaurant} table={table} />
      <OffersList
        currency={restaurant.currency}
        hasGuest={!!guest}
        offers={offers.map((o) => ({
          id: o.id,
          title: o.title,
          description: o.description,
          type: o.type,
          value: o.value,
          code: o.code,
          minOrder: o.minOrder,
          audience: o.audience,
          endsAt: o.endsAt ? o.endsAt.toISOString() : null,
          bannerUrl: o.bannerUrl,
          eligible: o.eligible,
          reason: o.reason,
          personal: o.personal,
          freeItemName: o.freeItemName,
        }))}
      />
    </>
  );
}
