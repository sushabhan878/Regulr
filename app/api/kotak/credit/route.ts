import {sql} from 'drizzle-orm';
import {db} from '@/db';
import {credentials,verifyProof} from '@/lib/billing/kotak';
import {fail,ok,handler} from '@/lib/api';

export const POST=handler(async(req:Request)=>{
  const config=credentials();
  if (!config || Number(req.headers.get('content-length')??Infinity)>1024) return fail(400,'invalid','Unavailable.');
  const e=verifyProof(await req.text(),req.headers,config.key);
  if (!e) return fail(401,'invalid','Invalid proof.');
  const [device]=(await db.execute(sql`WITH active AS (
    SELECT id FROM regulr_observers WHERE id=${e.deviceId} AND paired_at IS NOT NULL AND revoked_at IS NULL FOR SHARE
  ), saved AS (
    INSERT INTO regulr_proofs(device_id,digest,paise)
    SELECT id,${e.digest},${e.paise} FROM active ON CONFLICT DO NOTHING
  ) SELECT id FROM active`)).rows;
  return device ? ok({received:true}) : fail(401,'revoked','Device unavailable.');
});
