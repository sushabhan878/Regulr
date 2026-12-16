import { badRequest, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { RESOURCES, invalidate } from '@/lib/admin/resources';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ resource: string }> };

/** GET /api/admin/<resource> - list */
export const GET = handler(async (req: Request, ctx: Ctx) => {
  const { resource } = await ctx.params;
  const auth = await adminContext({ write: resource === 'customers' });
  if (!auth.ok) return auth.response;
  const def = RESOURCES[resource];
  if (!def) return notFound(`Unknown resource "${resource}".`);

  const params = new URL(req.url).searchParams;
  return ok({ data: await def.list(auth.restaurant.id, params) });
});

/** POST /api/admin/<resource> - create */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { resource } = await ctx.params;
  const def = RESOURCES[resource];
  if (!def?.create) {
    // Still behind the guard: whether a resource exists is not public.
    const auth = await adminContext();
    if (!auth.ok) return auth.response;
    return badRequest(`"${resource}" cannot be created here.`);
  }

  const auth = await adminContext({ write: !def.staffCanWrite });
  if (!auth.ok) return auth.response;

  const { data, response } = await parseBody(req, def.create.schema);
  if (response) return response;

  const row = await def.create.run(auth.restaurant.id, data as never);
  invalidate(def.tags);
  return ok({ data: row }, { status: 201 });
});
