import { cookies } from 'next/headers';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { customers, diningTables, type Customer, type DiningTable } from '@/db/schema';
import {
  CUSTOMER_COOKIE,
  DEVICE_COOKIE,
  TABLE_COOKIE,
  verifyCustomerToken,
} from '@/lib/session';

/** The verified guest behind the current request, if any. */
export async function getGuest(restaurantId: string): Promise<Customer | null> {
  const jar = await cookies();
  const session = await verifyCustomerToken(jar.get(CUSTOMER_COOKIE)?.value);
  if (!session || session.restaurantId !== restaurantId) return null;

  const row = await db.query.customers.findFirst({
    where: and(
      eq(customers.id, session.sub),
      eq(customers.restaurantId, restaurantId),
    ),
  });
  return row ?? null;
}

/** The table the QR code pointed at, resolved from the cookie middleware set. */
export async function getActiveTable(
  restaurantId: string,
): Promise<DiningTable | null> {
  const jar = await cookies();
  const token = jar.get(TABLE_COOKIE)?.value;
  if (!token) return null;
  const row = await db.query.diningTables.findFirst({
    where: and(
      eq(diningTables.restaurantId, restaurantId),
      eq(diningTables.qrToken, token),
    ),
  });
  return row ?? null;
}

export async function getTableByToken(restaurantId: string, token: string) {
  const row = await db.query.diningTables.findFirst({
    where: and(
      eq(diningTables.restaurantId, restaurantId),
      eq(diningTables.qrToken, token),
    ),
  });
  return row ?? null;
}

/** The anonymous device id middleware assigns, used for spin cooldowns. */
export async function getDeviceId(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(DEVICE_COOKIE)?.value ?? null;
}
