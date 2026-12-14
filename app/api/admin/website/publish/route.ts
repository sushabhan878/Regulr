/**
 * Make the builder's working copy the live website.
 *
 * Only the revision travels: what gets published is the draft already saved
 * on the server, so what goes live is exactly what the owner last saw saved,
 * and an unsaved keystroke cannot sneak past the sanitiser.
 */
import { and, eq, sql } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { fail, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { TAGS } from '@/lib/cache';
import { docRevision, draftDoc, freshRestaurant } from '@/lib/data/site';
import { publishDraftSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const POST = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const { data, response } = await parseBody(req, publishDraftSchema);
  if (response) return response;

  const current = await freshRestaurant(ctx.restaurant.id);
  if (!current) return notFound('This restaurant is no longer available.');
  const doc = draftDoc(current);
  if (!doc) return fail(400, 'nothing_to_publish', 'Pick a template first.');
  if (docRevision(doc) !== data.revision) {
    return fail(409, 'website_changed', 'Your website was changed in another tab or by a teammate. Reload to get the latest version.');
  }

  const [row] = await db.update(restaurants).set({
    websiteDoc: doc,
    websiteDraft: null,
    websiteMode: 'hosted',
    websiteTemplate: doc.template,
    updatedAt: new Date(),
  }).where(and(
    eq(restaurants.id, current.id),
    sql`${restaurants.websiteDraft} IS NOT DISTINCT FROM ${current.websiteDraft ? JSON.stringify(current.websiteDraft) : null}::jsonb`,
  )).returning({ id: restaurants.id });
  if (!row) return fail(409, 'website_changed', 'Your website was changed in another tab or by a teammate. Reload to get the latest version.');

  revalidateTag(TAGS.restaurant);
  return ok({ data: { revision: docRevision(doc), publishedRevision: docRevision(doc) } });
});
