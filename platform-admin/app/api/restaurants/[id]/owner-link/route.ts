import { route } from '@/lib/api';
import { callMain } from '@/lib/main-api';

export const dynamic = 'force-dynamic';

/** A fresh set-password link for the restaurant's owner. */
export const POST = route(null, async ({ op, params }) =>
  Response.json(await callMain(`/restaurants/${encodeURIComponent(params.id)}/owner-link`, {}, op)),
);
