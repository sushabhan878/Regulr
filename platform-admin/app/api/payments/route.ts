import {z} from 'zod';
import {route,fail} from '@/lib/api';
import {callMain} from '@/lib/main-api';

const schema=z.discriminatedUnion('action',[
  z.object({action:z.literal('pair')}),
  z.object({action:z.literal('revoke'),device:z.string().uuid()}),
  z.object({action:z.literal('reconcile'),invoice:z.string().uuid(),suffix:z.string().regex(/^\d{4}$/),csv:z.string().max(4096)}),
]);
export const POST=route(schema,async ({op,data,req})=>{
  if (!req.headers.get('origin') || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403,'Same-origin JSON required.');
  return Response.json(await callMain('/billing',data,op),{headers:{'Cache-Control':'no-store'}});
});
