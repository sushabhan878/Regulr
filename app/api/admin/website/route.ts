import { eq } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants, type Restaurant } from '@/db/schema';
import { badRequest, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { siteUrls } from '@/lib/data/urls';
import { normalizeLink } from '@/lib/safe-url';
import { websiteSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const settings = (row: Restaurant) => ({
  mode: row.websiteMode,
  url: row.websiteUrl ?? row.social?.website ?? '',
  built: Boolean(row.websiteDoc || row.websiteDraft || row.websiteTemplate),
});

export const GET = handler(async () => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;
  const r = ctx.restaurant;
  const urls = await siteUrls({ restaurantId: r.id, slug: r.slug });
  return ok({ data: { ...settings(r), siteUrl: urls.site, siteIsCustom: urls.siteIsCustom, menuUrl: urls.menu } });
});

/** Switch between no website, an external one and one built here. */
export const PUT = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const { data, response } = await parseBody(req, websiteSchema);
  if (response) return response;

  let websiteUrl: string | undefined;
  if (data.mode === 'external') {
    const external = normalizeLink(data.url ?? '');
    if ('problem' in external) return badRequest(external.problem, { url: external.problem });
    websiteUrl = external.url;
  }

  const [row] = await db.update(restaurants).set({
    websiteMode: data.mode,
    websiteUrl,
    updatedAt: new Date(),
  }).where(eq(restaurants.id, ctx.restaurant.id)).returning();

  if (!row) return notFound('This restaurant is no longer available.');
  revalidateTag(TAGS.restaurant);
  return ok({ data: settings(row) });
});
