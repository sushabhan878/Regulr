import { z } from 'zod';
import { fail, route } from '@/lib/api';
import { audit, setSignupStatus } from '@/lib/data';

export const dynamic = 'force-dynamic';

/**
 * Mark a Get started request as contacted, rejected or new again. Turning one
 * into a restaurant goes through POST /api/restaurants with its signupId.
 */
export const PATCH = route(
  z.object({ status: z.enum(['new', 'contacted', 'rejected']) }),
  async ({ op, data, params }) => {
    if (!(await setSignupStatus(params.id, data.status))) return fail(404, 'No such request.');
    await audit(op, `signup.${data.status}`, { signupId: params.id });
    return Response.json({ data: { id: params.id, status: data.status } });
  },
);
