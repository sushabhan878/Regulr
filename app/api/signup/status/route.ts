import {db} from '@/db';
import {sql} from 'drizzle-orm';
import {z} from 'zod';
import {hash} from '@/lib/billing/kotak';
import {finishSignup} from '@/lib/billing/fulfil';
import {handler,parseBody,ok,fail} from '@/lib/api';

export const POST=handler(async(req:Request)=>{
  const {data,response}=await parseBody(req,z.object({token:z.string().uuid()}));
  if(response) return response;
  const [row]=(await db.execute(sql`SELECT i.id,i.status,o.mailed_at,
    now()>=i.created_at+interval '15 minutes' AS expired,now()>o.finished_at+interval '1 minute' AS delayed
    FROM regulr_onboarding o JOIN regulr_invoices i ON i.onboarding_id=o.id
    WHERE o.access_hash=${hash(data.token)}`)).rows;
  if(!row) return fail(404,'missing','Checkout unavailable.');
  if(row.status==='OBSERVED_SUCCESS') await finishSignup(String(row.id));
  return ok({status:row.mailed_at?'created':row.status==='VERIFIED' && row.delayed?'resend':
    row.status==='PENDING' && row.expired?'EXPIRED':row.status},{headers:{'Cache-Control':'no-store'}});
});
