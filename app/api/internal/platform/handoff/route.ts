import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { restaurants, users } from '@/db/schema';
import { fail, notFound, ok } from '@/lib/api';
import { siteUrls } from '@/lib/data/urls';
import { audit } from '@/lib/platform/audit';
import { internalRoute } from '@/lib/platform/internal-auth';
import { signHandoffToken } from '@/lib/session';

export const dynamic = 'force-dynamic';

const schema = z.object({
  restaurantId: z.string().uuid(),
  actor: z.object({ id: z.string().uuid(), email: z.string().email() }),
});

/**
 * "Open this restaurant's dashboard" from the console. Returns a URL on the
 * restaurant's own admin address that signs the operator in there, once,
 * within a minute.
 */
export const POST = internalRoute(schema, async ({ restaurantId, actor }) => {
  const [user, restaurant] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, actor.id) }),
    db.query.restaurants.findFirst({ where: eq(restaurants.id, restaurantId) }),
  ]);
  if (!user?.isActive || !user.isPlatformAdmin) return fail(403, 'forbidden', 'Not a platform admin.');
  if (!restaurant) return notFound('No such restaurant.');
  if (!restaurant.isActive) {
    return fail(409, 'suspended', 'Reactivate this restaurant to open its dashboard.');
  }

  const token = await signHandoffToken({ sub: user.id, restaurantId, jti: randomUUID() });
  const { admin } = await siteUrls({ restaurantId, slug: restaurant.slug });

  await audit({ actor, action: 'restaurant.open', restaurantId });

  return ok({
    data: { url: `${new URL(admin).origin}/api/admin/handoff?token=${encodeURIComponent(token)}` },
  });
});
