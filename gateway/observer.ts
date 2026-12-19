import { parseStatement } from './statement';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Env, Sql } from './shared';
import { matches, reject, reply, applyEvidence } from './shared';

const hash = (token:string) => createHash('sha256').update(token).digest('hex');
const sign = (key:string,value:string) => createHmac('sha256',key).update(value).digest('hex');
const uuid = z.string().uuid();
export async function android(req:Request,path:string,env:Env,sql:Sql) {
  if (path==='/stage/enroll') {
    if (!matches(req.headers.get('X-Stage-Key'),env.STATEMENT_KEY)) return reject(401);
    // A short-lived manual code is a separate namespace from legacy APK tokens.
    const code = req.headers.get('X-Enrollment-Mode')==='manual' ? randomBytes(10).toString('hex') : undefined;
    const enrollmentToken = code ? hash('regulr-pilot:'+code) : randomBytes(32).toString('hex');
    const [row] = await sql`INSERT INTO youpi_stage.devices(token_hash) VALUES(${hash(enrollmentToken)})
      RETURNING expires`;
    if(code) return reply({code,expiresAt:new Date(row.expires).getTime()});
    return reply({enrollmentToken,merchantId:env.MERCHANT,version:'v1',
      serverUrl:new URL(req.url).origin,expiresAt:new Date(row.expires).getTime()});
  }
  if (Number(req.headers.get('content-length') ?? Infinity)>4096) return reject(413);
  const raw = await req.text();
  const data = JSON.parse(raw);
  if (path==='/stage/revoke') {
    if (!matches(req.headers.get('X-Stage-Key'),env.STATEMENT_KEY)) return reject(401);
    await sql`UPDATE youpi_stage.devices SET revoked=now() WHERE id=${uuid.parse(data.deviceId)}`;
    return reply({revoked:true});
  }
  if (path==='/api/v1/pollers/android/pair') {
    const manual = typeof data.code==='string';
    const token = manual ? hash('regulr-pilot:'+z.string().regex(/^[a-f0-9]{20}$/).parse(data.code))
      : z.string().regex(/^[a-f0-9]{64}$/).parse(data.enrollmentToken);
    if (!manual && data.merchantId!==env.MERCHANT) return reject(401);
    const [paired] = await sql`UPDATE youpi_stage.devices SET paired=now()
      WHERE token_hash=${hash(token)} AND expires>now() AND paired IS NULL AND revoked IS NULL RETURNING id`;
    if (!paired) return reject(401);
    return reply({paired:true,deviceId:paired.id,signingKey:sign(env.OBSERVER_KEY,'android:'+paired.id)});
  }
  const id = uuid.parse(data.deviceId);
  if (id!==req.headers.get('X-Device-Id')) return reject(401);
  if (path==='/api/v1/pollers/android/heartbeat') {
    // The shipped APK does not sign heartbeats. Never use them to authorize payments.
    const [device] = await sql`SELECT id FROM youpi_stage.devices WHERE id=${id} AND paired IS NOT NULL AND revoked IS NULL`;
    return device ? reply({ok:true}) : reject(401);
  }
  const time = req.headers.get('X-Timestamp');
  if (!time || !/^\d{13}$/.test(time) || data.timestamp!==Number(time) || Math.abs(Date.now()-Number(time))>300000 ||
      !matches(req.headers.get('X-Signature'),sign(sign(env.OBSERVER_KEY,'android:'+id),raw+':'+time))) return reject(401);
  if (path==='/stage/credit') {
    const proof = z.object({
      deviceId:uuid,timestamp:z.number().int(),digest:z.string().regex(/^[a-f0-9]{64}$/),
      paise:z.union([z.literal(100),z.literal(149900),z.literal(1999900)]), simulated:z.boolean(),
    }).strict().parse(data);
    const [device] = await sql`SELECT id FROM youpi_stage.devices WHERE id=${id}
      AND paired IS NOT NULL AND revoked IS NULL`;
    if (!device) return reject(401);
    await sql`INSERT INTO youpi_stage.credits(device,digest,paise,simulated)
      VALUES(${id},${proof.digest},${proof.paise},${proof.simulated}) ON CONFLICT DO NOTHING`;
    return reply({received:true});
  }
  // Only synthetic credits are permitted in this environment. Never retain raw SMS.
  const credit = /^INR (1499|19999)\.00 credited UTR (\d{12}) order ([a-f0-9-]{36})$/.exec(String(data.body));
  if (!credit || data.sender!=='REGULR-TEST') return reject(422);
  const [device] = await sql`UPDATE youpi_stage.devices SET last_seen=now()
    WHERE id=${id} AND paired IS NOT NULL AND revoked IS NULL RETURNING id`;
  if (!device) return reject(401);
  return applyEvidence(sql,env,{paymentId:credit[3],reference:credit[2],
    amountPaise:Number(credit[1])*100,account:'regulr-simulation'},false);
}

// A trusted operator must provide the payer's reference and the relevant invoice.
// No automatic attribution by price, proximity or last four digits.
export async function matchCredit(req:Request,sql:Sql,env:Env) {
  if (!matches(req.headers.get('X-Stage-Key'),env.STATEMENT_KEY)) return reject(401);
  if (Number(req.headers.get('content-length') ?? Infinity)>1024) return reject(413);
  const e=z.object({deviceId:uuid,paymentId:uuid,reference:z.string().regex(/^[0-9]{12}$/),
    simulated:z.boolean()}).strict().parse(await req.json());
  const key=sign(env.OBSERVER_KEY,'android:'+e.deviceId);
  const digest=sign(key,(e.simulated?'test:':'kotak:')+e.reference);
  const reference=sign(env.OBSERVER_KEY,'rrn:'+e.reference);
  const [match]=await sql`
    UPDATE youpi_stage.sessions s SET state='OBSERVED_SUCCESS',observed_at=now(),reference=${reference}
    FROM youpi_stage.credits c JOIN youpi_stage.devices d ON c.device=d.id
    WHERE d.id=${e.deviceId} AND d.revoked IS NULL AND c.digest=${digest}
      AND c.simulated=${e.simulated} AND c.paise=s.paise AND c.received BETWEEN s.created_at AND s.expires_at
      AND s.merchant=${env.MERCHANT} AND s.id=${e.paymentId}
      AND s.metadata->>'proofMode'=${e.simulated?'test':'kotak'}
      AND s.state='INITIATED' AND s.expires_at>now()
    RETURNING s.state`;
  return match ? reply({status:match.state}) : reject(409);
}

export async function statement(req:Request,sql:Sql,env:Env) {
  if (!req.headers.get('content-type')?.startsWith('text/csv') ||
      Number(req.headers.get('content-length') ?? Infinity)>65536) return reject(400);
  const parsed = parseStatement(await req.text());
  if (!parsed) return reject(422);
  const {credits,debits,review} = parsed;
  const candidates=credits.map(c=>({...c,protectedRef:sign(env.OBSERVER_KEY,'rrn:'+c.reference)}));
  const rows = await sql`
    WITH credits AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(candidates)}::jsonb)
      AS c(reference text,paise int,"protectedRef" text))
    UPDATE youpi_stage.sessions s SET state='RECONCILED',settled_at=now()
    FROM credits c WHERE s.reference IN (c.reference,c."protectedRef") AND s.paise=c.paise
      AND s.account='regulr-simulation' AND s.merchant=${env.MERCHANT} AND s.state='OBSERVED_SUCCESS'
    RETURNING s.reference`;
  return reply({debits,review,reconciled:rows.length,unmatchedOrAlreadyProcessed:credits.length-rows.length});
}
