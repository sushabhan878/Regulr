import { handler, notFound, ok } from '@/lib/api';
import { getActiveTable, getGuest } from '@/lib/data/guest';
import { getRestaurant } from '@/lib/data/restaurant';
import { isBirthdayWeek } from '@/lib/offers';

export const dynamic = 'force-dynamic';

/** What the client needs to render the cart and prefill checkout. */
export const GET = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');

  const [guest, table] = await Promise.all([getGuest(r.id), getActiveTable(r.id)]);

  return ok({
    restaurant: {
      name: r.name,
      currency: r.currency,
      taxPercent: r.taxPercent,
    },
    table: table ? { number: table.number, label: table.label } : null,
    guest: guest
      ? {
          name: guest.name,
          mobile: guest.mobile,
          dob: guest.dob,
          verified: !!guest.mobileVerifiedAt,
          visitCount: guest.visitCount,
          isBirthdayWeek: isBirthdayWeek(guest.dob),
        }
      : null,
  });
});
