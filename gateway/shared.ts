import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';



export type Env = {
  RECEIVER: {fetch(request:Request):Promise<Response>};
  STAGE_DB: string; MERCHANT: string; API_KEY: string; SIGNING_KEY: string;
  OBSERVER_KEY: string; STATEMENT_KEY: string;
};
export type Sql = import('@neondatabase/serverless').NeonQueryFunction<false, false>;
export const uuid = z.string().uuid();
export const account = 'regulr-simulation';
export const payment = z.object({
  orderId: uuid, currency: z.literal('INR'), amount: z.enum(['1499.00','19999.00']),
  returnUrl: z.string().max(300), metadata: z.object({regulrMerchant:uuid}).passthrough(),
}).strict();
const evidence = z.object({
  paymentId: uuid, account: z.literal(account), amountPaise:z.number().int().positive(),
  reference:z.string().regex(/^[0-9]{12}$/),
}).strict();
export function matches(value:string|null, key:string) {
  if (!key || !value) return false;
  const bytes = Buffer.from(value);
  return bytes.length === Buffer.byteLength(key) && timingSafeEqual(bytes,Buffer.from(key));
}
export const reply = (data:unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export const reject = (status:number) => reply({error:'Request rejected'},status);

export async function applyEvidence(sql:Sql, env:Env, data:unknown, statement:boolean) {
  const e = evidence.parse(data);
  e.reference=createHmac('sha256',env.OBSERVER_KEY).update('rrn:'+e.reference).digest('hex');
  // Staging uses a simulated bank reference. A statement can only match an earlier alert.
  const [s] = statement ? await sql`
    UPDATE youpi_stage.sessions SET state='RECONCILED',settled_at=now()
    WHERE merchant=${env.MERCHANT} AND NOT (metadata ? 'proofMode') AND id=${e.paymentId} AND state='OBSERVED_SUCCESS'
      AND paise=${e.amountPaise} AND account=${e.account} AND reference=${e.reference}
    RETURNING state` : await sql`
    UPDATE youpi_stage.sessions SET state='OBSERVED_SUCCESS',observed_at=now(),reference=${e.reference}
    WHERE merchant=${env.MERCHANT} AND NOT (metadata ? 'proofMode') AND id=${e.paymentId} AND state='INITIATED'
      AND expires_at>now() AND paise=${e.amountPaise} AND account=${e.account}
    RETURNING state`;
  if (s) return reply({status:s.state});
  const [prior] = await sql`SELECT state FROM youpi_stage.sessions WHERE merchant=${env.MERCHANT}
    AND id=${e.paymentId} AND account=${e.account} AND reference=${e.reference} AND paise=${e.amountPaise}`;
  return prior && (!statement || prior.state==='RECONCILED') ? reply({status:prior.state}) : reject(409);
}
