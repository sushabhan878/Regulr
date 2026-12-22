import { handler, notFound, ok } from '@/lib/api';
import { getOffersForGuest } from '@/lib/data/offers';
import { getDeviceId, getGuest } from '@/lib/data/guest';
import { getRestaurant } from '@/lib/data/restaurant';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');
  const [guest, deviceId] = await Promise.all([getGuest(r.id), getDeviceId()]);
  const list = await getOffersForGuest(r.id, guest, deviceId);
  return ok({
    currency: r.currency,
    offers: list.map((o) => ({
      id: o.id,
      isPrize: o.isPrize,
      title: o.title,
      description: o.description,
      type: o.type,
      value: o.value,
      code: o.code,
      minOrder: o.minOrder,
      audience: o.audience,
      endsAt: o.endsAt,
      bannerUrl: o.bannerUrl,
      eligible: o.eligible,
      reason: o.reason,
      personal: o.personal,
      freeItemName: o.freeItemName,
    })),
  });
});
