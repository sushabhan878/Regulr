import { randomBytes } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { internalRoute } from '@/lib/platform/internal-auth';
import { fail,ok } from '@/lib/api';
import { credentials,bankRow,reconcile,hash } from '@/lib/billing/kotak';

const actor=z.object({id:z.string().uuid(),email:z.string().email()});
const schema=z.discriminatedUnion('action',[
  z.object({actor,action:z.literal('pair')}),
  z.object({actor,action:z.literal('revoke'),device:z.string().uuid()}),
  z.object({actor,action:z.literal('reconcile'),invoice:z.string().uuid(),suffix:z.string().regex(/^\d{4}$/),csv:z.string().max(4096)}),
]);
export const POST=internalRoute(schema,async data=>{
  const cfg=credentials();
  if (!cfg) return fail(503,'disabled','Kotak is not configured.');
  if (data.action==='pair') {
    const code=randomBytes(10).toString('hex');
    await db.execute(sql`INSERT INTO regulr_observers(code_hash,issued_by) VALUES(${hash(code)},${data.actor.id})`);
    return ok({code},{headers:{'Cache-Control':'no-store'}});
  }
  if (data.action==='revoke') {
    await db.execute(sql`UPDATE regulr_observers SET revoked_at=now() WHERE id=${data.device}`);
    return ok({message:'Device revoked.'});
  }
  const credit=bankRow(data.csv);
  if (data.suffix!==cfg.suffix || !credit || !await reconcile(data.invoice,data.actor.id,credit,cfg.key))
    return fail(409,'unmatched','No match. Check the receiving account, invoice, time, statement and phone alert.');
  return ok({message:'Bank credit matched. Plan activated.'});
});
