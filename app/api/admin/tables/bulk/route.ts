import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { diningTables } from '@/db/schema';
import { badRequest, handler, ok, parseBody } from '@/lib/api';
import { randomToken } from '@/lib/admin/tokens';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { bulkTableSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Adds a run of tables at once: "tables 1 to 20". Skips numbers in use. */
export const POST = handler(async (req: Request) => {
  // Tables in bulk is an owner or manager change, not a staff one.
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, bulkTableSchema);
  if (response) return response;
  if (data.to < data.from) return badRequest('The last number is below the first.');
  if (data.to - data.from > 199) return badRequest('Add at most 200 tables at a time.');

  const restaurant = ctx.restaurant;
  const existing = await db
    .select({ number: diningTables.number })
    .from(diningTables)
    .where(eq(diningTables.restaurantId, restaurant.id));
  const taken = new Set(existing.map((t) => t.number));

  const toCreate = [];
  for (let n = data.from; n <= data.to; n++) {
    if (taken.has(n)) continue;
    toCreate.push({
      restaurantId: restaurant.id,
      number: n,
      label: `Table ${n}`,
      qrToken: randomToken(),
    });
  }

  if (toCreate.length) await db.insert(diningTables).values(toCreate);

  revalidateTag(TAGS.tables);
  return ok({
    created: toCreate.length,
    skipped: data.to - data.from + 1 - toCreate.length,
  });
});
