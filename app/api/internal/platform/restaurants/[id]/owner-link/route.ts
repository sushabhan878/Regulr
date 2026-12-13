import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { members, restaurants } from '@/db/schema';
import { notFound, ok } from '@/lib/api';
import { audit } from '@/lib/platform/audit';
import { internalRoute } from '@/lib/platform/internal-auth';
import { LINK_TTL_HOURS, issuePasswordLink, ownerLinkUrl } from '@/lib/platform/password-links';

export const dynamic = 'force-dynamic';

const schema = z.object({
  actor: z.object({ id: z.string().uuid(), email: z.string().email() }),
});

/**
 * A fresh set-password link for the restaurant's first owner: for a link that
 * expired unused, or an owner who forgot their password. Any earlier link for
 * them stops working.
 */
export const POST = internalRoute<z.infer<typeof schema>, { id: string }>(
  schema,
  async ({ actor }, { id }) => {
    const restaurant = await db.query.restaurants.findFirst({ where: eq(restaurants.id, id) });
    if (!restaurant) return notFound('No such restaurant.');

    const [owner] = await db
      .select({ userId: members.userId })
      .from(members)
      .where(and(eq(members.restaurantId, id), eq(members.role, 'owner')))
      .orderBy(asc(members.createdAt))
      .limit(1);
    if (!owner) return notFound('This restaurant has no owner account.');

    const { token, expiresAt } = await issuePasswordLink({
      userId: owner.userId,
      purpose: 'reset',
      createdBy: actor.id,
    });

    await audit({ actor, action: 'owner.setup_link', restaurantId: id });

    return ok({
      data: {
        link: await ownerLinkUrl(restaurant, token),
        expiresAt: expiresAt.toISOString(),
        hours: LINK_TTL_HOURS,
      },
    });
  },
);
