import type { Metadata } from 'next';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { diningTables } from '@/db/schema';
import { QrPrintSheet } from '@/components/admin/qr-print-sheet';
import { adminPageContext } from '@/lib/auth';
import { siteUrls } from '@/lib/data/urls';

export const metadata: Metadata = {
  title: 'Print QR codes',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

export default async function PrintQrPage() {
  const { restaurant } = await adminPageContext();
  // Printed and stuck to a table for years, so these must carry this
  // restaurant's own guest address.
  const urls = await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug });

  const tables = await db
    .select({
      id: diningTables.id,
      number: diningTables.number,
      label: diningTables.label,
      qrToken: diningTables.qrToken,
    })
    .from(diningTables)
    .where(eq(diningTables.restaurantId, restaurant.id))
    .orderBy(asc(diningTables.number));

  return (
    <div data-theme="minimal_fresh" className="min-h-dvh bg-surface">
      <QrPrintSheet
        restaurantName={restaurant.name}
        tagline={restaurant.tagline}
        baseUrl={urls.menu}
        tables={tables}
      />
    </div>
  );
}
