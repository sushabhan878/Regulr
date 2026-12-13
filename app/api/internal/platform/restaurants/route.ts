import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { signups } from '@/db/schema';
import { badRequest, ok } from '@/lib/api';
import { audit } from '@/lib/platform/audit';
import { internalRoute } from '@/lib/platform/internal-auth';
import { issuePasswordLink, ownerLinkUrl } from '@/lib/platform/password-links';
import { provisionRestaurant } from '@/lib/platform/provision';
import { provisionSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const schema = provisionSchema.extend({
  actor: z.object({ id: z.string().uuid(), email: z.string().email() }),
  /** Set when the console is turning a "Get started" request into a restaurant. */
  signupId: z.string().uuid().optional(),
});

/** Set up a restaurant on behalf of the platform console. */
export const POST = internalRoute(schema, async ({ actor, signupId, ...input }) => {
  const result = await provisionRestaurant(input);
  if (!result.ok) return badRequest(result.message, { [result.field]: result.message });

  if (signupId) {
    await db
      .update(signups)
      .set({ status: 'converted', restaurantId: result.restaurant.id, updatedAt: new Date() })
      .where(and(eq(signups.id, signupId)));
  }

  await audit({
    actor,
    action: 'restaurant.create',
    restaurantId: result.restaurant.id,
    detail: { slug: result.restaurant.slug, ownerEmail: input.ownerEmail, ownerIsNew: result.ownerIsNew, signupId },
  });

  let setupLink: string | null = null;
  if (result.ownerIsNew) {
    const { token } = await issuePasswordLink({ userId: result.ownerId, createdBy: actor.id });
    setupLink = await ownerLinkUrl(result.restaurant, token);
  }

  return ok({
    data: {
      id: result.restaurant.id,
      name: result.restaurant.name,
      slug: result.restaurant.slug,
      ownerIsNew: result.ownerIsNew,
      setupLink,
    },
  });
});
