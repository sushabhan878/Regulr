import {sql} from 'drizzle-orm';
import {z} from 'zod';
import {db} from '@/db';
import {credentials,hash,deviceKey} from '@/lib/billing/kotak';
import {fail,ok,parseBody,handler} from '@/lib/api';
import {rateLimit,clientIp} from '@/lib/rate-limit';

export const POST=handler(async(req:Request)=>{
  const config=credentials();
  if (!config) return fail(503,'disabled','Pairing unavailable.');
  if (!(await rateLimit('pair:'+clientIp(req),10,600)).ok) return fail(429,'limit','Try later.');
  const {data,response}=await parseBody(req,z.object({code:z.string().regex(/^[a-f0-9]{20}$/)}).strict());
  if (response) return response;
  const [device]=(await db.execute(sql`UPDATE regulr_observers SET paired_at=now()
    WHERE code_hash=${hash(data.code)} AND paired_at IS NULL AND revoked_at IS NULL AND expires_at>now()
    RETURNING id`)).rows;
  if (!device) return fail(401,'expired','Invalid or expired code.');
  return ok({deviceId:device.id,signingKey:deviceKey(config.key,String(device.id))},{headers:{'Cache-Control':'no-store'}});
});
