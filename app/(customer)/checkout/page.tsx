import type { Metadata } from 'next';
import { CheckoutFlow } from '@/components/customer/checkout-flow';
import { PageHeader } from '@/components/customer/page-header';
import { getActiveTable, getGuest } from '@/lib/data/guest';
import { requireRestaurant } from '@/lib/data/restaurant';
import { isBirthdayWeek } from '@/lib/offers';
import { emailIsConsoleOnly } from '@/lib/email';

export const metadata: Metadata = { title: 'Checkout' };
export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const restaurant = await requireRestaurant();
  const [guest, table] = await Promise.all([
    getGuest(restaurant.id),
    getActiveTable(restaurant.id),
  ]);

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
