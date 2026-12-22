import type { Metadata } from 'next';
import { OffersList } from '@/components/customer/offers-list';
import { getDeviceId, getGuest } from '@/lib/data/guest';
import { getActiveBill } from '@/lib/data/orders';
import { hasBillOffer } from '@/lib/offers';
import { getOffersForGuest } from '@/lib/data/offers';
import { requireRestaurant } from '@/lib/data/restaurant';

export const metadata: Metadata = { title: 'Offers' };
export const dynamic = 'force-dynamic';

export default async function OffersPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const restaurant = await requireRestaurant();
  const [guest, deviceId] = await Promise.all([
    getGuest(restaurant.id),
    getDeviceId(),
  ]);
  const [offers, bill, params] = await Promise.all([
    getOffersForGuest(restaurant.id, guest, deviceId),
    guest ? getActiveBill(restaurant.id, guest.id) : null,
    searchParams,
  ]);

  return (
    <OffersList
      currency={restaurant.currency}
      fromCheckout={params.from === 'checkout'}
      lockedId={bill?.offerSnapshot?.id ?? bill?.offerId ?? null}
      lockedTitle={hasBillOffer(bill) ? bill?.offerSnapshot?.title ?? 'Existing offer' : null}
      hasGuest={!!guest}
      offers={offers.map((o) => ({
        id: o.id,
        isPrize: o.isPrize,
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
  );
}
