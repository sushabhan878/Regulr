import { revalidateTag } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { notFound, ok } from '@/lib/api';
import { TAGS } from '@/lib/cache';
import { invalidateSessions } from '@/lib/data/session-check';
import { audit } from '@/lib/platform/audit';
import { internalRoute } from '@/lib/platform/internal-auth';

export const dynamic = 'force-dynamic';

const schema = z.object({
  isActive: z.boolean(),
  actor: z.object({ id: z.string().uuid(), email: z.string().email() }),
});

/**
 * Suspend or reactivate. Suspended means fully off: the menu, the website and
 * the order API answer 404, and nobody on the team can sign in.
 */
export const POST = internalRoute<z.infer<typeof schema>, { id: string }>(
  schema,
  async ({ isActive, actor }, { id }) => {
    const rows = await db
      .update(restaurants)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(restaurants.id, id))
      .returning({ id: restaurants.id, slug: restaurants.slug });
    if (rows.length === 0) return notFound('No such restaurant.');

    // Without these the cached row keeps the public pages up for minutes, and
    // open dashboard sessions keep working (lib/data/tenant.ts).
    revalidateTag(TAGS.restaurant);
    invalidateSessions();

    await audit({
      actor,
      action: isActive ? 'restaurant.reactivate' : 'restaurant.suspend',
      restaurantId: id,
      detail: { slug: rows[0].slug },
    });

    return ok({ data: { id, isActive } });
  },
);
