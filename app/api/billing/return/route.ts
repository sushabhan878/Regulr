import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { platformAdminUrl } from '@/lib/data/urls';

// Browser redirects have no authority to settle an invoice.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('invoice');
  if (!z.string().uuid().safeParse(id).success) return new Response(null, { status: 400 });
  const [row] = (await db.execute(sql`
    SELECT r.slug FROM regulr_invoices i JOIN restaurants r ON r.id = i.restaurant_id
    WHERE i.id = ${id}
  `)).rows;
  if (!row) return new Response(null, { status: 404 });
  return Response.redirect(new URL('/admin/profile#billing', platformAdminUrl(String(row.slug))), 303);
}
