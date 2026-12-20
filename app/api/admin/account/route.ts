import { handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { membershipsFor, setName } from '@/lib/data/accounts';
import { accountNameSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Who am I, and which restaurants can I open? Powers the account card. */
export const GET = handler(async () => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;
  const { session } = ctx;

  const memberships = await membershipsFor({
    id: session.sub,
    isPlatformAdmin: Boolean(session.platform),
  });

  return ok({
    data: {
      email: session.email,
      name: session.name ?? null,
      role: session.role,
      isPlatformAdmin: Boolean(session.platform),
      current: session.restaurantId,
      restaurants: memberships.map((m) => ({
        id: m.restaurantId,
        name: m.name,
        slug: m.slug,
        role: m.role,
      })),
    },
  });
});

export const PATCH = handler(async (req: Request) => {
  const ctx = await adminContext({ ownerOnly: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, accountNameSchema);
  if (response) return response;

  await setName(ctx.session.sub, data.name);
  // The name is a claim in the cookie, so it only refreshes on the next sign
  // in. Harmless: nothing is authorised by it.
  return ok({ data: { name: data.name } });
});
