import {sql} from 'drizzle-orm';
import {db} from '@/db';
import {credentials,verifyAuto} from '@/lib/billing/kotak';
import {acceptCredit} from '@/lib/billing/automatic';
import {finishSignup} from '@/lib/billing/fulfil';
import {fail,ok,handler} from '@/lib/api';

export const POST=handler(async(req:Request)=>{
  const config=credentials();
  if (!config || Number(req.headers.get('content-length')??Infinity)>1024) return fail(400,'invalid','Unavailable.');
  const e=verifyAuto(await req.text(),req.headers,config.key);
  if(!e) return fail(401,'invalid','Invalid proof.');
  if(e.kind==='state'){
    const updated=await db.execute(sql`UPDATE regulr_observers SET auto_seen=now(), auto_on=${e.enabled},auto_stamp=${e.timestamp}
      WHERE id=${e.deviceId} AND paired_at IS NOT NULL AND revoked_at IS NULL AND auto_stamp<${e.timestamp} RETURNING id`);
    if(!updated.rows.length) return fail(409,'invalid','Device unavailable.');
  }else{
    const match=await acceptCredit(e);
    if(!match) return fail(403,'invalid','Device unavailable.');
    if(match.id) await finishSignup(String(match.id));
  }
  return ok({received:true});
});
