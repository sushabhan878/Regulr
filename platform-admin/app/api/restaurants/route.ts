import { z } from 'zod';
import { route } from '@/lib/api';
import { callMain } from '@/lib/main-api';

export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter the restaurant name').max(80),
  slug: z.string().trim().toLowerCase().min(1, 'Choose an address').max(40),
  ownerName: z.string().trim().min(1, "Enter the owner's name").max(80),
  ownerEmail: z.string().trim().email("Enter the owner's email").max(200),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(80).optional(),
  starter: z.boolean().default(false),
  signupId: z.string().uuid().optional(),
});

/**
 * Add a restaurant. The setup itself runs in the restaurant app, the one copy
 * of that logic, which also clears its caches.
 */
export const POST = route(schema, async ({ op, data }) =>
  Response.json(await callMain('/restaurants', data, op)),
);
