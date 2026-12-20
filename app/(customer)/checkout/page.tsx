import type { Metadata } from 'next';
import { CheckoutFlow } from '@/components/customer/checkout-flow';
import { PageHeader } from '@/components/customer/page-header';
import { getActiveTable, getDeviceId, getGuest } from '@/lib/data/guest';
import { getOffersForGuest } from '@/lib/data/offers';
import { gamesConfig, requireRestaurant } from '@/lib/data/restaurant';
import { isBirthdayWeek } from '@/lib/offers';
import { emailIsConsoleOnly } from '@/lib/email';

export const metadata: Metadata = { title: 'Checkout' };
export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const restaurant = await requireRestaurant();
  const [guest, table, deviceId] = await Promise.all([
    getGuest(restaurant.id),
    getActiveTable(restaurant.id),
    getDeviceId(),
  ]);
  const allOffers = await getOffersForGuest(restaurant.id, guest, deviceId);
  const config = gamesConfig(restaurant);
  const spinEnabled = config.spin.enabled && config.spin.prizes.length >= 2;

  const tableLabel = table ? table.label ?? `Table ${table.number}` : null;

  return (
    <>
      <PageHeader
        title="Checkout"
        subtitle={tableLabel ?? restaurant.name}
        backTo="/cart"
      />
      <CheckoutFlow
        currency={restaurant.currency}
        restaurantName={restaurant.name}
        tableLabel={tableLabel}
        emailConsoleOnly={emailIsConsoleOnly()}
        spinEnabled={spinEnabled}
        offers={allOffers
          .filter((o) => o.eligible)
          .map((o) => ({
            id: o.id,
            title: o.title,
            code: o.code,
            minOrder: o.minOrder,
            isPrize: o.isPrize,
          }))}
        guest={
          guest
            ? {
                name: guest.name,
                mobile: guest.mobile,
                email: guest.email,
                dob: guest.dob,
                verified: !!guest.mobileVerifiedAt,
                visitCount: guest.visitCount,
                isBirthdayWeek: isBirthdayWeek(guest.dob),
              }
            : null
        }
      />
    </>
  );
}
