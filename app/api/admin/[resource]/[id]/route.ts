import { badRequest, fail, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { CustomerHasOpenOrders, RESOURCES, invalidate } from '@/lib/admin/resources';
import { OrderStatusConflict } from '@/lib/data/orders';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ resource: string; id: string }> };

/** GET /api/admin/<resource>/<id> - read one, where the resource supports it */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const auth = await adminContext();
  if (!auth.ok) return auth.response;

  const { resource, id } = await ctx.params;
  const def = RESOURCES[resource];
  if (!def?.getOne) return badRequest(`"${resource}" cannot be read one by one.`);

  const row = await def.getOne(auth.restaurant.id, id);
  if (!row) return notFound('That record no longer exists.');
  return ok({ data: row });
});

/** PUT /api/admin/<resource>/<id> - update */
export const PUT = handler(async (req: Request, ctx: Ctx) => {
  const { resource, id } = await ctx.params;
  const def = RESOURCES[resource];
  if (!def?.update) {
    const guard = await adminContext();
    if (!guard.ok) return guard.response;
    return badRequest(`"${resource}" cannot be updated here.`);
  }

  // Staff may move an order along; they may not edit the menu. The resource
  // itself says which it is.
  const auth = await adminContext({ write: !def.staffCanWrite });
  if (!auth.ok) return auth.response;

  const { data, response } = await parseBody(req, def.update.schema);
  if (response) return response;

  // The id is always paired with the session's restaurant, so a guessed id
  // from another tenant finds nothing rather than updating someone else's row.
  let row;
  try {
    row = await def.update.run(auth.restaurant.id, id, data as never);
  } catch (err) {
    if (err instanceof OrderStatusConflict) {
      return fail(409, 'order_status_conflict', 'This order is no longer at that step. Refresh the order board.');
    }
    throw err;
  }
  if (!row) return notFound('That record no longer exists.');
  invalidate(def.tags);
  return ok({ data: row });
});

/** PATCH behaves like PUT: the admin forms always send the whole record. */
export const PATCH = PUT;

/** DELETE /api/admin/<resource>/<id> */
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const { resource, id } = await ctx.params;
  const def = RESOURCES[resource];
  if (!def?.remove) {
    const guard = await adminContext();
    if (!guard.ok) return guard.response;
    return badRequest(`"${resource}" cannot be deleted here.`);
  }

  // Deleting is an owner or manager action even where editing is not.
  const auth = await adminContext({ write: true });
  if (!auth.ok) return auth.response;

  let row;
  try {
    row = await def.remove(auth.restaurant.id, id);
  } catch (err) {
    if (err instanceof CustomerHasOpenOrders) {
      return fail(409, 'open_orders', 'Finish or cancel this customer’s open orders before erasing their details.');
    }
    throw err;
  }
  if (!row) return notFound('That record no longer exists.');
  invalidate(def.tags);
  return ok({ data: row });
});
