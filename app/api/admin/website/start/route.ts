/**
 * Start (or restart) the website builder from a template.
 *
 * Writes only the working copy: the live website does not change until the
 * owner publishes. Picking a template while a site is already live is
 * therefore safe to try - Discard in the builder brings the live one back.
 */
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { basicsOf, docRevision } from '@/lib/data/site';
import { buildTemplateDoc } from '@/lib/site/presets';
import { startSiteSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const POST = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const { data, response } = await parseBody(req, startSiteSchema);
  if (response) return response;

  const doc = buildTemplateDoc(data.template, basicsOf(ctx.restaurant));
  const [row] = await db.update(restaurants).set({
    websiteDraft: doc,
    websiteTemplate: data.template,
    updatedAt: new Date(),
  }).where(eq(restaurants.id, ctx.restaurant.id)).returning({ id: restaurants.id });

  if (!row) return notFound('This restaurant is no longer available.');
  return ok({ data: { revision: docRevision(doc) } });
});
