import { and, eq, sql } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants, type Restaurant, type SiteContent } from '@/db/schema';
import { badRequest, fail, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { loadSiteView, siteRevision } from '@/lib/data/site';
import { siteUrls } from '@/lib/data/urls';
import { normalizeLink } from '@/lib/safe-url';
import { templateId } from '@/lib/site/templates';
import { publishSiteSchema, siteDesignSchema, websiteSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function design(row: Restaurant) {
  return {
    mode: row.websiteMode,
    url: row.websiteUrl ?? row.social?.website ?? '',
    template: templateId(row.websiteTemplate),
    content: row.websiteContent ?? {},
    revision: siteRevision(row),
  };
}

export const GET = handler(async () => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;

  const r = ctx.restaurant;
  const urls = await siteUrls({ restaurantId: r.id, slug: r.slug });
  return ok({ data: { ...design(r), siteUrl: urls.site, siteIsCustom: urls.siteIsCustom, menuUrl: urls.menu } });
});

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
    websiteTemplate: data.template ? templateId(data.template) : undefined,
    websiteContent: data.content === undefined ? undefined : clean(data.content),
    updatedAt: new Date(),
  }).where(eq(restaurants.id, ctx.restaurant.id)).returning();

  if (!row) return notFound('This restaurant is no longer available.');
  revalidateTag(TAGS.restaurant);
  return ok({ data: design(row) });
});

const conflict = () => fail(409, 'website_changed', 'The website changed in another session. Reload before publishing.');

export const PATCH = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const { data, response } = await parseBody(req, publishSiteSchema);
  if (response) return response;

  const r = ctx.restaurant;
  if (r.websiteMode !== 'hosted' || siteRevision(r) !== data.revision) return conflict();

  const [row] = await db.update(restaurants).set({
    websiteTemplate: data.template,
    websiteContent: clean(data.content),
    updatedAt: new Date(),
  }).where(and(
    eq(restaurants.id, r.id),
    eq(restaurants.websiteMode, 'hosted'),
    sql`${restaurants.websiteTemplate} IS NOT DISTINCT FROM ${r.websiteTemplate}`,
    sql`${restaurants.websiteContent} IS NOT DISTINCT FROM ${r.websiteContent ? JSON.stringify(r.websiteContent) : null}::jsonb`,
  )).returning();

  if (!row) return conflict();
  revalidateTag(TAGS.restaurant);
  return ok({ data: design(row) });
});

export const POST = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  if (ctx.restaurant.websiteMode !== 'hosted') return notFound('Enable a website template to preview changes.');
  const { data, response } = await parseBody(req, siteDesignSchema);
  if (response) return response;

  const { template, content } = data;
  return ok({ data: await loadSiteView(ctx.restaurant, template, clean(content)) });
});

function clean(input: SiteContent): SiteContent {
  const content = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== ''),
  ) as SiteContent;
  const highlights = content.highlights?.filter(({ title, body }) => title || body);
  const gallery = content.gallery?.filter(Boolean);
  if (highlights?.length) content.highlights = highlights;
  else delete content.highlights;
  if (gallery?.length) content.gallery = gallery;
  else delete content.gallery;

  if (content.bookingUrl) {
    const url = normalizeLink(content.bookingUrl);
    if ('url' in url) content.bookingUrl = url.url;
  }
  return content;
}
