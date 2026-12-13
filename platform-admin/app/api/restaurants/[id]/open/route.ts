import { route } from '@/lib/api';
import { callMain } from '@/lib/main-api';

export const dynamic = 'force-dynamic';

/**
 * "Open dashboard": the restaurant app hands back a one-minute sign-in link on
 * that restaurant's own admin address. This console cannot set a cookie there.
 */
export const POST = route(null, async ({ op, params }) =>
  Response.json(await callMain('/handoff', { restaurantId: params.id }, op)),
);
