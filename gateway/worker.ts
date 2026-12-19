import { neon } from '@neondatabase/serverless';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { android, statement, matchCredit } from './observer';
import { checkoutQr } from './qr';
import { type Sql, type Env, matches, reply, reject, account, payment, uuid, applyEvidence } from './shared';
async function create(req:Request, env:Env, sql:Sql, body:unknown) {
  const p = payment.parse(body);
  const target = 'https://regulr.studio/api/billing/return?invoice=' + p.orderId;
  if (p.metadata.regulrMerchant !== env.MERCHANT || p.returnUrl !== target ||
      req.headers.get('Idempotency-Key') !== p.orderId) return reject(400);
  const paise = p.amount === '1499.00' ? 149900 : 1999900;
  const [s] = await sql`
    INSERT INTO youpi_stage.sessions AS s(merchant,invoice,paise,account,metadata,return_url)
    VALUES (${env.MERCHANT},${p.orderId},${paise},${account},${JSON.stringify(p.metadata)}::jsonb,${target})
    ON CONFLICT (merchant,invoice) DO UPDATE SET invoice=excluded.invoice
    WHERE s.paise=excluded.paise AND s.metadata=excluded.metadata AND s.return_url=excluded.return_url
    RETURNING id,state`;
  if (!s) return reject(409);
  return reply({paymentId:s.id, orderId:p.orderId, amount:p.amount, amountPaise:String(paise),
    currency:'INR',status:s.state,checkoutUrl:new URL(req.url).origin+'/checkout/'+s.id},201);
}

async function drain(sql:Sql, env:Env) {
  await sql`UPDATE youpi_stage.sessions SET state='EXPIRED' WHERE state='INITIATED' AND expires_at<=now()`;
  const jobs = await sql`
    WITH batch AS (
      SELECT id FROM youpi_stage.outbox WHERE delivered IS NULL AND due<=now()
      ORDER BY due LIMIT 10 FOR UPDATE SKIP LOCKED
    )
    UPDATE youpi_stage.outbox o SET attempts=attempts+1,
      due=now()+make_interval(secs=>least(3600,30 * power(2,least(attempts,7))::int))
    FROM batch b, youpi_stage.sessions s WHERE o.id=b.id AND o.payment=s.id
    RETURNING o.id,o.outcome,s.id AS payment,s.merchant,s.invoice,s.paise,s.metadata`;
  const events = [];
  for (const job of jobs) {
    const timestamp = Date.now();
    const event = job.outcome;
    const payload = Buffer.from(JSON.stringify({deliveryId:job.id, timestamp, event,
      paymentId:job.payment,orderId:job.invoice,amountPaise:job.paise,metadata:job.metadata,
      currency:'INR',method:'UPI',settlementState:event==='RECONCILED' ? event :
        event==='OBSERVED_SUCCESS' ? 'NOT_RECONCILED' : 'NOT_APPLICABLE'}));
    const signature = createHmac('sha256',env.SIGNING_KEY).update(timestamp+'.').update(payload).digest('hex');
    const headers = new Headers({'X-Gateway-Event':event,'X-Gateway-Delivery-Id':job.id,
      'X-Gateway-Timestamp':String(timestamp),'X-Gateway-Signature-V2':'sha256='+signature});
    const received = await env.RECEIVER.fetch(new Request('https://receiver.internal/api/webhooks/youpi',
      {method:'POST',headers,body:new Uint8Array(payload)}));
    if (received.status!==204) continue;
    await sql`UPDATE youpi_stage.outbox SET delivered=now() WHERE id=${job.id}`;
    events.push({paymentId:job.payment,event});
  }
  return reply({events});
}

async function checkout(sql:Sql,id:string,origin:string) {
  const [s] = await sql`SELECT paise, CASE WHEN state='INITIATED' AND expires_at<=now()
    THEN 'EXPIRED' ELSE state END AS status FROM youpi_stage.sessions WHERE id=${uuid.parse(id)}`;
  if (!s) return reject(404);
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Regulr · Test checkout</title>
    <style>body{font:16px system-ui;background:#f4f6f2;color:#16382b;margin:0;padding:8vh 20px}
    main{max-width:410px;margin:auto;border-radius:24px;background:white;padding:32px}
    strong{font-size:32px}small{color:#904e03}p{line-height:1.6}a{color:#145c42}</style>
    <main><small>YOUPI · TEST MODE</small><h1>Regulr ${s.paise===149900?'monthly':'lifetime'}</h1>
    <strong>₹${(s.paise/100).toLocaleString('en-IN')}</strong><p>${s.status.replaceAll('_',' ')}</p>
    <p>Simulation only. No money will be collected and no subscription will be activated.</p>
    <div>${await checkoutQr(origin+"/checkout/"+id)}</div><p>Scan to view this test page on another device.</p><a href="">Refresh status</a></main></html>`,{headers:{'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
}

const gateway = {
  async scheduled(_event:unknown,env:Env) {
    const sql=neon(env.STAGE_DB);
    await drain(sql,env);
    await sql`DELETE FROM youpi_stage.credits WHERE received<now()-interval '24 hours'`;
  },
  async fetch(req:Request,env:Env,ctx:{waitUntil(p:Promise<unknown>):void}) {
    try {
      const path = new URL(req.url).pathname;
      const sql = neon(env.STAGE_DB);
      if (req.method==='GET' && path.startsWith('/checkout/')) return await checkout(sql,path.slice(10),new URL(req.url).origin);
      if (req.method!=='POST') return reject(404);
      if (['/stage/credit','/stage/enroll','/stage/revoke','/api/v1/pollers/android/pair','/api/v1/pollers/android/heartbeat','/api/v1/observers/sms'].includes(path)) {
        const response = await android(req,path,env,sql);
        if (response.ok && path==='/api/v1/observers/sms') ctx.waitUntil(drain(sql,env));
        return response;
      }
      if (path==='/stage/statement.csv' || path==='/stage/match') {
        if (!matches(req.headers.get('X-Stage-Key'),env.STATEMENT_KEY)) return reject(401);
        const response = path==='/stage/match' ? await matchCredit(req,sql,env) : await statement(req,sql,env);
        if (response.ok) ctx.waitUntil(drain(sql,env));
        return response;
      }
      const createPayment = path==='/api/v1/payments';
      const observe = path==='/stage/observation';
      if (!createPayment && !observe && path!=='/stage/statement' && path!=='/stage/drain') return reject(404);
      if (createPayment ? !matches(req.headers.get('X-Merchant-Key'),env.API_KEY) ||
          req.headers.get('X-Merchant-Id')!==env.MERCHANT :
          !matches(req.headers.get('X-Stage-Key'),observe ? env.OBSERVER_KEY : env.STATEMENT_KEY)) return reject(401);
      if (path==='/stage/drain') return await drain(sql,env);
      if (!req.headers.get('content-type')?.startsWith('application/json') ||
          Number(req.headers.get('content-length') ?? Infinity)>8192) return reject(400);
      const data = await req.json();
      if (createPayment) return await create(req,env,sql,data);
      const response = await applyEvidence(sql,env,data,!observe);
      if (response.ok) ctx.waitUntil(drain(sql,env));
      return response;
    } catch (e) {
      if (e instanceof z.ZodError || e instanceof SyntaxError) return reject(400);
      if ((e as {code?:string}).code==='23505') return reject(409);
      return reject(503);
    }
  }
};

export default gateway;

