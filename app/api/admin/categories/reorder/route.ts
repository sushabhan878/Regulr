import { and, eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { categories } from '@/db/schema';
import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { reorderSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Persists a drag-and-drop reorder for categories: ids in their new display order. */
export const PUT = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, reorderSchema);
  if (response) return response;

  const restaurant = ctx.restaurant;

  await db.transaction(async (tx) => {
    for (const [index, id] of data.ids.entries()) {
      await tx
        .update(categories)
        .set({ sortOrder: index })
        .where(
          and(eq(categories.restaurantId, restaurant.id), eq(categories.id, id)),
        );
    }
  });

  revalidateTag(TAGS.menu);
  return ok({ status: 'reordered', count: data.ids.length });
});
