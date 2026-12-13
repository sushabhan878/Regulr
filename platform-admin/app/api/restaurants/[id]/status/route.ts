import { z } from 'zod';
import { route } from '@/lib/api';
import { callMain } from '@/lib/main-api';

export const dynamic = 'force-dynamic';

/** Suspend or reactivate, through the restaurant app so its caches clear at once. */
export const POST = route(z.object({ isActive: z.boolean() }), async ({ op, data, params }) =>
  Response.json(await callMain(`/restaurants/${encodeURIComponent(params.id)}/status`, data, op)),
);
