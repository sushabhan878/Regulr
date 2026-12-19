import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { settle } from './record';
import { parseStatement } from '@/gateway/statement';

export const merchant = 'regulr-kotak-v1';
export const hash = (s:string)=>createHash('sha256').update(s).digest('hex');
export const mac = (key:string,s:string)=>createHmac('sha256',key).update(s).digest('hex');
export function credentials() {
  const key=process.env.KOTAK_BILLING_KEY, vpa=process.env.KOTAK_VPA, name=process.env.KOTAK_PAYEE;
  const suffix=process.env.KOTAK_ACCOUNT_SUFFIX;
  if (!key || key.length<48 || !vpa || !name || !suffix || !/^\d{4}$/.test(suffix)) return;
  return {key,vpa,name,suffix};
}
export function liveCheckout() {
  return process.env.KOTAK_CHECKOUT==='enabled' ? credentials() : undefined;
}
export const deviceKey=(key:string,id:string)=>mac(key,'regulr-device:'+id);
const proofSchema=z.object({
  deviceId:z.string().uuid(),digest:z.string().regex(/^[a-f0-9]{64}$/),
  paise:z.union([z.literal(100),z.literal(149900),z.literal(1999900)]),
  timestamp:z.number().int(), simulated:z.literal(false),
}).strict();

const autoBase=z.object({deviceId:z.string().uuid(),timestamp:z.number().int()});
const autoSchema=z.discriminatedUnion('kind',[
  autoBase.extend({kind:z.literal('state'),enabled:z.boolean()}).strict(),
  autoBase.extend({kind:z.literal('credit'),digest:z.string().regex(/^[a-f0-9]{64}$/),
    paise:z.number().int().refine(n=>[149900,1999900].some(b=>n<=b && n>b-100)),
    sentAt:z.number().int().refine(n=>n>Date.now()-900000 && n<=Date.now()+60000)}).strict(),
]);
export const verifyProof=(raw:string,h:Headers,key:string)=>verify(raw,h,key,proofSchema);
export const verifyAuto=(raw:string,h:Headers,key:string)=>verify(raw,h,key,autoSchema);
function verify<T extends {deviceId:string;timestamp:number}>(raw:string,headers:Headers,key:string,schema:z.ZodType<T>) {
  const id=headers.get('x-device-id'), time=headers.get('x-timestamp'), sig=headers.get('x-signature');
  if (!id || !time || !sig || !/^[a-f0-9]{64}$/.test(sig) || !/^\d{13}$/.test(time) ||
      Math.abs(Date.now()-Number(time))>300000) return;
  const expected=mac(deviceKey(key,id),raw+':'+time);
  if (!timingSafeEqual(Buffer.from(expected),Buffer.from(sig))) return;
  try {
    const e=schema.parse(JSON.parse(raw));
    if (e.deviceId===id && e.timestamp===Number(time)) return e;
  } catch { return; }
}

// Only the Kotak 9-column layout is accepted. The operator confirms the
// account separately because the CSV rows don't identify the recipient.
export function bankRow(text:string) {
  const parsed=parseStatement(text,true);
  if (!parsed || parsed.credits.length!==1 || parsed.review || parsed.debits || !parsed.kotak) return;
  const credit=parsed.credits[0];
  const m=/^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})$/.exec(credit.time ?? '');
  if (!m) return;
  const iso=m[3]+'-'+m[2]+'-'+m[1]+'T'+m[4]+':'+m[5];
  const instant=Date.parse(iso+':00+05:30');
  if (!Number.isFinite(instant) || new Date(instant+19800000).toISOString().slice(0,16)!==iso) return;
  return {...credit,instant:new Date(instant).toISOString()};
}

export async function reconcile(invoiceId:string,actor:string,credit:NonNullable<ReturnType<typeof bankRow>>,key:string,database=db) {
  const ref=mac(key,'rrn:'+credit.reference);
  return database.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${ref},0))`);
    const [invoice]=(await tx.execute(sql`
      SELECT i.restaurant_id FROM regulr_invoices i JOIN regulr_claims c ON c.invoice_id=i.id
      WHERE i.id=${invoiceId} AND i.merchant_id=${merchant} AND i.status='MANUAL_REVIEW'
        AND i.amount_paise=${credit.paise} AND c.reference_hash=${ref} AND c.approved_at IS NULL
        AND ${credit.instant}::timestamptz BETWEEN date_trunc('minute',i.created_at) AND least(now(),i.created_at+interval '15 minutes')
        AND NOT EXISTS (SELECT 1 FROM regulr_claims WHERE reference_hash=${ref} AND approved_at IS NOT NULL)
      FOR UPDATE OF i,c`)).rows;
    if (!invoice) return false;
    const proofs=(await tx.execute(sql`
      SELECT d.id,p.digest FROM regulr_proofs p JOIN regulr_observers d ON d.id=p.device_id
      WHERE d.revoked_at IS NULL AND d.paired_at IS NOT NULL AND p.invoice_id IS NULL AND p.paise=${credit.paise}
        AND p.received_at BETWEEN ${credit.instant}::timestamptz AND ${credit.instant}::timestamptz+interval '20 minutes'
      FOR SHARE OF d,p`)).rows;
    if (!proofs.some(p=>p.digest===mac(deviceKey(key,String(p.id)),'kotak:'+credit.reference))) return false;
    await tx.execute(sql`UPDATE regulr_claims SET approved_at=now(), approved_by=${actor},
      bank_time=${credit.instant} WHERE invoice_id=${invoiceId}`);
    await settle(tx,String(invoice.restaurant_id),invoiceId);
    return true;
  });
}
