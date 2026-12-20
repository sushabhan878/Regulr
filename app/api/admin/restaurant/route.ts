import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { profileSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const PUT = handler(async (req: Request) => {
  // The restaurant profile is an owner or manager change, not a staff one.
  const ctx = await adminContext({ ownerOnly: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, profileSchema);
  if (response) return response;

  const current = ctx.restaurant;

  /** Absent means "leave it alone"; present but empty means "clear it". */
  const keep = <T>(given: T | undefined, existing: T) =>
    given === undefined ? existing : given || null;

  const [row] = await db
    .update(restaurants)
    .set({
      name: data.name,
      tagline: keep(data.tagline, current.tagline),
      phone: keep(data.phone, current.phone),
      email: keep(data.email, current.email),
      address: keep(data.address, current.address),
      currency: data.currency,
      taxPercent: data.taxPercent,
      hours: data.hours ? (data.hours as never) : current.hours,
      social: data.social ?? current.social,
      updatedAt: new Date(),
    })
    .where(eq(restaurants.id, current.id))
    .returning();

  revalidateTag(TAGS.restaurant);
  return ok({ data: row });
});
