import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants, type GamesConfig } from '@/db/schema';
import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { gamesConfigSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const PUT = handler(async (req: Request) => {
  // The games config is an owner or manager change, not a staff one.
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, gamesConfigSchema);
  if (response) return response;

  const current = ctx.restaurant;
  const config: GamesConfig = {
    enabled: data.enabled,
    spin: {
      enabled: data.spin.enabled,
      cooldownHours: data.spin.cooldownHours,
      prizes: data.spin.prizes.map((p) => ({
        label: p.label,
        weight: p.weight,
        offerId: p.offerId || null,
      })),
    },
  };

  const [row] = await db
    .update(restaurants)
    .set({ gamesConfig: config, updatedAt: new Date() })
    .where(eq(restaurants.id, current.id))
    .returning();

  revalidateTag(TAGS.restaurant);
  return ok({ data: row.gamesConfig });
});
