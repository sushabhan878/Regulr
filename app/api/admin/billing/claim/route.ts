import {sql} from 'drizzle-orm';
import {z} from 'zod';
import {db} from '@/db';
import {adminContext} from '@/lib/auth';
import {fail,handler,ok,parseBody} from '@/lib/api';
import {credentials,mac,merchant} from '@/lib/billing/kotak';

export const POST=handler(async(req:Request)=>{
  const auth=await adminContext({write:true});
  if (!auth.ok) return auth.response;
  const config=credentials();
  if (!config || auth.session.role!=='owner' || auth.session.platform ||
      req.headers.get('origin')!==new URL(req.url).origin || !req.headers.get('content-type')?.startsWith('application/json'))
    return fail(403,'forbidden','Owner sign-in required.');
  const {data,response}=await parseBody(req,z.object({id:z.string().uuid(),reference:z.string().regex(/^\d{12}$/)}));
  if (response) return response;
  const [saved]=(await db.execute(sql`
    WITH claimed AS (
      UPDATE regulr_invoices SET status='MANUAL_REVIEW',payment_id=id::text
      WHERE id=${data.id} AND restaurant_id=${auth.restaurant.id} AND merchant_id=${merchant}
      AND auto_device IS NULL AND status='PENDING' AND created_at>now()-interval '15 minutes' RETURNING id
    ) INSERT INTO regulr_claims(invoice_id,reference_hash)
      SELECT id,${mac(config.key,'rrn:'+data.reference)} FROM claimed RETURNING invoice_id`)).rows;
  return saved ? ok({received:true}) : fail(409,'closed','Checkout closed. If you paid, contact support before paying again.');
});
