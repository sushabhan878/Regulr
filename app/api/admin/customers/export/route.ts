import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { customers } from '@/db/schema';
import { handler } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { toMajor } from '@/lib/money';

export const dynamic = 'force-dynamic';

/** Escape a value for CSV, and neutralise spreadsheet formula injection. */
function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const GET = handler(async () => {
  // A CSV of every guest's name, mobile number, email and birthday leaving the
  // building is an owner decision, not something a shift account should do.
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const restaurant = ctx.restaurant;
  const rows = await db
    .select()
    .from(customers)
    .where(and(eq(customers.restaurantId, restaurant.id)))
    .orderBy(desc(customers.totalSpent));

  const header = [
    'Name',
    'Mobile',
    'Email',
    'Date of birth',
    'Verified',
    'Visits',
    `Total spent (${restaurant.currency})`,
    'Last visit',
    'Joined',
  ];

  const body = rows.map((c) =>
    [
      c.name,
      `+${c.mobile}`,
      c.email ?? '',
      c.dob ?? '',
      c.mobileVerifiedAt ? 'yes' : 'no',
      c.visitCount,
      toMajor(c.totalSpent).toFixed(2),
      c.lastVisitAt ? c.lastVisitAt.toISOString().slice(0, 10) : '',
      c.createdAt.toISOString().slice(0, 10),
    ]
      .map(csvCell)
      .join(','),
  );

  // BOM so Excel opens UTF-8 names correctly.
  const csv = `﻿${[header.map(csvCell).join(','), ...body].join('\r\n')}`;
  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="customers-${restaurant.slug}-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
});
