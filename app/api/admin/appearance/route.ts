import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { appearanceSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const PUT = handler(async (req: Request) => {
  // Theme and colours is an owner or manager change, not a staff one.
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, appearanceSchema);
  if (response) return response;

  const current = ctx.restaurant;

  /**
   * A key that is absent means "leave it alone"; a key that is present but
   * empty means "clear it". Without that distinction a partial payload would
   * silently wipe the logo and cover.
   */
  const keep = <T>(given: T | undefined, existing: T) =>
    given === undefined ? existing : given || null;

  const [row] = await db
    .update(restaurants)
    .set({
      theme: data.theme,
      accentColor: keep(data.accentColor, current.accentColor),
      logoUrl: keep(data.logoUrl, current.logoUrl),
      coverUrl: keep(data.coverUrl, current.coverUrl),
      updatedAt: new Date(),
    })
    .where(eq(restaurants.id, current.id))
    .returning();

  revalidateTag(TAGS.restaurant);
  return ok({ data: row });
});
