import { and, eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { menuItems } from '@/db/schema';
import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { reorderSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Persists a drag-and-drop reorder: ids in their new display order. */
export const PUT = handler(async (req: Request) => {
  // The menu order is an owner or manager change, not a staff one.
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, reorderSchema);
  if (response) return response;

  const restaurant = ctx.restaurant;

  await db.transaction(async (tx) => {
    for (const [index, id] of data.ids.entries()) {
      await tx
        .update(menuItems)
        .set({ sortOrder: index, updatedAt: new Date() })
        .where(
          and(eq(menuItems.restaurantId, restaurant.id), eq(menuItems.id, id)),
        );
    }
  });

  revalidateTag(TAGS.menu);
  return ok({ status: 'reordered', count: data.ids.length });
});
