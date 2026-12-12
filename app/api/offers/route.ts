import { handler, notFound, ok } from '@/lib/api';
import { getOffersForGuest } from '@/lib/data/offers';
import { getGuest } from '@/lib/data/guest';
import { getRestaurant } from '@/lib/data/restaurant';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');
  const guest = await getGuest(r.id);
  const list = await getOffersForGuest(r.id, guest);
  return ok({
    currency: r.currency,
    offers: list.map((o) => ({
      id: o.id,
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
