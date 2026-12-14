/**
 * The builder's working copy.
 *
 *   PUT     autosave. Carries the revision the builder last saw; if the draft
 *           changed since (another tab, another teammate) it is refused with
 *           409 rather than silently overwriting their work.
 *   DELETE  throw the working copy away and go back to what is live.
 */
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { restaurants } from '@/db/schema';
import { fail, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { docRevision, draftDoc, freshRestaurant, publishedDoc } from '@/lib/data/site';
import { sanitizeDoc } from '@/lib/site/doc';
import { templateId } from '@/lib/site/templates';
import { saveDraftSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const conflict = () => fail(409, 'website_changed', 'Your website was changed in another tab or by a teammate. Reload to get the latest version.');

export const PUT = handler(async (req: Request) => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const { data, response } = await parseBody(req, saveDraftSchema);
  if (response) return response;

  const current = await freshRestaurant(ctx.restaurant.id);
  if (!current) return notFound('This restaurant is no longer available.');
  if (docRevision(draftDoc(current)) !== data.revision) return conflict();

  const { doc, problems } = sanitizeDoc(data.doc, templateId(current.websiteTemplate));
  const [row] = await db.update(restaurants).set({ websiteDraft: doc }).where(and(
    eq(restaurants.id, current.id),
    sql`${restaurants.websiteDraft} IS NOT DISTINCT FROM ${current.websiteDraft ? JSON.stringify(current.websiteDraft) : null}::jsonb`,
  )).returning({ id: restaurants.id });
  if (!row) return conflict();

  // When something was refused, send the cleaned copy so the builder shows what was saved.
  return ok({ data: { revision: docRevision(doc), problems, ...(problems.length ? { doc } : {}) } });
});

export const DELETE = handler(async () => {
  const ctx = await adminContext({ write: true });
  if (!ctx.ok) return ctx.response;
  const [row] = await db.update(restaurants).set({ websiteDraft: null })
    .where(eq(restaurants.id, ctx.restaurant.id)).returning();
  if (!row) return notFound('This restaurant is no longer available.');
  const live = publishedDoc(row);
  return ok({ data: { doc: live, revision: docRevision(live) } });
});
