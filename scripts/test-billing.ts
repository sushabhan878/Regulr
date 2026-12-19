import {acceptCredit,reserveAutomatic} from '../lib/billing/automatic';
import {verifyAuto} from '../lib/billing/kotak';
import { checkPilot } from './kotak-pilot';
import {bankRow,merchant as kotak,mac,deviceKey,reconcile,verifyProof} from '../lib/billing/kotak';
import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../db/schema';
import { availability, reserve } from '../lib/billing/invoices';
import { verifyDelivery } from '../lib/billing/youpi';
import { recordDelivery } from '../lib/billing/record';

async function test() {
  const client = new Client({connectionString: process.env.DATABASE_URL});
  await client.connect();
  try {
    // A private temporary schema keeps all fixtures off the application tables.
    const root = drizzle(client, {schema});
    await root.transaction(async database => {
      await client.query('SET LOCAL search_path TO pg_temp, pg_catalog');
      await client.query('CREATE TEMP TABLE restaurants (id uuid PRIMARY KEY DEFAULT gen_random_uuid())');
      await client.query(readFileSync('drizzle/0011_regulr_billing.sql','utf8').replaceAll('CREATE TABLE','CREATE TEMP TABLE'));

      const ids = (await client.query('INSERT INTO restaurants SELECT gen_random_uuid() FROM generate_series(1,52) RETURNING id')).rows;
      const merchant = randomUUID();
      const secret = randomUUID();
      await client.query("INSERT INTO regulr_invoices(restaurant_id, merchant_id, plan, amount_paise, lifetime_slot, status) SELECT id, $1, 'lifetime', 1999900, row_number() over (), 'RECONCILED' FROM restaurants WHERE id <> ALL($2::uuid[]) LIMIT 49", [merchant,ids.slice(0,3).map(r=>r.id)]);
      const invoice = await reserve(ids[0].id,merchant,'lifetime',database);
      assert(invoice);
      assert.equal(invoice.lifetime_slot,50);
      assert.equal((await reserve(ids[0].id,merchant,'lifetime',database))?.id,invoice.id);
      assert.equal(await reserve(ids[1].id,merchant,'lifetime',database),undefined);
      assert.equal(await availability(database),'All places reserved');
      const paymentId = randomUUID();
      await client.query('UPDATE regulr_invoices SET payment_id=$1 WHERE id=$2',[paymentId,invoice.id]);
      const event = { paymentId, orderId: invoice.id, event:'RECONCILED', settlementState:'RECONCILED',
        deliveryId:randomUUID(),timestamp:Date.now(),amountPaise:1999900,method:'UPI',currency:'INR',metadata:{regulrMerchant:merchant} };
      const bytes = Buffer.from(JSON.stringify(event));
      const headers = new Headers({
        'x-gateway-event':event.event,'x-gateway-delivery-id':event.deliveryId,'x-gateway-timestamp':String(event.timestamp),
        'x-gateway-signature-v2':'sha256='+createHmac('sha256',secret).update(event.timestamp+'.').update(bytes).digest('hex'),
      });
      assert(!verifyDelivery(headers,bytes,secret,'other'));
      assert(!verifyDelivery(headers,Buffer.concat([bytes,Buffer.from(' ')]),secret,merchant));
      const valid = verifyDelivery(headers,bytes,secret,merchant);
      assert(valid);
      assert.equal(await recordDelivery({...valid,amountPaise:1},merchant,database),409);
      assert.equal(await recordDelivery({...valid,event:'OBSERVED_SUCCESS',deliveryId:randomUUID()},merchant,database),204);
      assert.equal(await availability(database),'All places reserved');
      for (const e of [valid,valid,{...valid,event:'FAILED' as const,deliveryId:randomUUID()}])
        assert.equal(await recordDelivery(e,merchant,database),204);
      assert.equal(await availability(database),'Sold out');
      assert.equal((await client.query('SELECT * FROM regulr_deliveries')).rowCount,3);
      const monthly = await reserve(ids[2].id,merchant,'monthly',database);
      assert(monthly && monthly.amount_paise === 149900);
      const mid = randomUUID();
      await client.query('UPDATE regulr_invoices SET payment_id=$1 WHERE id=$2',[mid,monthly.id]);
      const renewal = {...valid,orderId:String(monthly.id),amountPaise:149900,paymentId:mid,deliveryId:randomUUID()};
      await recordDelivery(renewal,merchant,database);
      await recordDelivery({...renewal,deliveryId:randomUUID()},merchant,database);
      assert.equal((await client.query("SELECT id FROM regulr_invoices WHERE valid_until = paid_at + interval '1 month'")).rowCount,1);
      await client.query(readFileSync('drizzle/0012_kotak.sql','utf8').replaceAll('CREATE TABLE','CREATE TEMP TABLE'));
      await client.query(readFileSync('drizzle/0013_onboarding.sql','utf8').replaceAll('CREATE TABLE','CREATE TEMP TABLE'));
      await client.query(readFileSync('drizzle/0014_live_test.sql','utf8').replaceAll('CREATE TABLE','CREATE TEMP TABLE'));
      const actor=randomUUID(), device=randomUUID(), ref='012345678912';
      const key=deviceKey(secret,device);
      const digest=mac(key,'kotak:'+ref);
      const ts=Date.now();
      const raw=JSON.stringify({timestamp:ts,deviceId:device,paise:149900,simulated:false,digest});
      const h=new Headers({'x-device-id':device,'x-timestamp':String(ts),'x-signature':mac(key,raw+':'+ts)});
      assert(verifyProof(raw,h,secret));
      assert(!verifyProof(raw+' ',h,secret));
      const csv='Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr\n';
      const row=bankRow(csv+'1,18-12-2026 13:43,18-12-2026,UPI/Test/SBIN/'+ref+'/Test,UPI-123,1499,CR,0,CR');
      assert(row && row.instant==='2026-12-18T08:13:00.000Z');
      assert(!bankRow('account,reference,credit_inr\nregulr-simulation,'+ref+',1499.00'));
      const inv=await reserve(ids[2].id,kotak,'monthly',database);
      assert(inv);
      await client.query("UPDATE regulr_invoices SET status='MANUAL_REVIEW',created_at=$2::timestamptz-interval '1 minute' WHERE id=$1",[inv.id,row.instant]);
      await client.query('INSERT INTO regulr_claims(invoice_id,reference_hash) VALUES($1,$2)',[inv.id,mac(secret,'rrn:'+ref)]);
      await client.query("INSERT INTO regulr_observers(id,code_hash,issued_by,paired_at) VALUES($1,'test',$2,$3::timestamptz-interval '1 hour')",[device,actor,row.instant]);
      const match=(credit:typeof row)=>reconcile(String(inv.id),actor,credit,secret,database);
      assert.equal(await match(row),false);
      await client.query('INSERT INTO regulr_proofs(device_id,digest,paise,received_at) VALUES($1,$2,149900,$3)',[device,digest,row.instant]);
      assert.equal(await match({...row,paise:1999900}),false);
      assert.equal(await match({...row,reference:'999999999999'}),false);
      assert.equal(await match(row),true);
      assert.equal(await match(row),false);
      assert.equal((await client.query("SELECT id FROM regulr_invoices WHERE id=$1 AND status='RECONCILED' AND valid_until IS NOT NULL",[inv.id])).rowCount,1);
      const pilotRow=csv+'2,18-12-2026 13:43,18-12-2026,UPI/Test/SBIN/111122223333/Pilot,UPI-234,1,CR,0,CR';
      assert.equal(await checkPilot(client,secret,pilotRow),'missing-alert');
      const proof=mac(key,'kotak:111122223333');
      await client.query('INSERT INTO regulr_proofs(device_id,digest,paise,received_at) VALUES($1,$2,100,$3)',[device,proof,row.instant]);
      assert.equal(await checkPilot(client,secret,pilotRow),'matched');
      assert.equal(await checkPilot(client,secret,pilotRow.replace('111122223333','111122223334')),'reference-mismatch');
      assert.equal(await checkPilot(client,secret,pilotRow.replace('13:43','12:43')),'missing-alert');
      assert.equal(await checkPilot(client,secret,pilotRow.replace(',1,CR,',',951,CR,')),'invalid-row');
      const subject={restaurant:ids[2].id};
      assert((await reserveAutomatic(subject,'monthly',database)).error);
      await client.query("UPDATE regulr_observers SET auto_on=true,auto_seen=now()");
      assert((await reserveAutomatic(subject,'lifetime',database)).error);
      const first=(await reserveAutomatic(subject,'monthly',database)).invoice!;
      const signup={token:randomUUID(),details:{email:'test@example.invalid',restaurantName:'Test',ownerName:'Test',phone:'1234567890'}};
      const second=(await reserveAutomatic(signup,'monthly',database)).invoice!;
      assert.equal(first.amount_paise,149899);
      assert.equal(second.amount_paise,149898);
      assert.equal((await reserveAutomatic(signup,'monthly',database)).invoice?.id,second.id);
      const credit={deviceId:device,paise:149899,sentAt:Date.now()+2000,digest:mac(key,'new')};
      const signed=JSON.stringify({...credit,kind:'credit',timestamp:ts});
      h.set('x-signature',mac(key,signed+':'+ts));
      assert(verifyAuto(signed,h,secret));
      assert(!verifyAuto(signed+' ',h,secret));
      assert(!(await acceptCredit({...credit,sentAt:1,digest:mac(key,'old')},database))?.id);
      assert(!(await acceptCredit({...credit,paise:149897,digest:mac(key,'wrong')},database))?.id);
      for(let n=0;n<2;n++) assert.equal((await acceptCredit(credit,database))?.id,first.id);
      assert.equal((await client.query("SELECT id FROM regulr_invoices WHERE status='VERIFIED'")).rowCount,1);
      assert.equal((await acceptCredit({...credit,paise:149898,digest:mac(key,'signup')},database))?.id,second.id);
      assert.equal((await client.query("SELECT id FROM regulr_invoices WHERE status='OBSERVED_SUCCESS' AND restaurant_id IS NULL")).rowCount,1);
      await client.query('UPDATE regulr_observers SET revoked_at=now() WHERE id=$1',[device]);
      assert.equal(await checkPilot(client,secret,pilotRow),'missing-alert');
      throw new Error('rollback-fixtures');
    }).catch(e => { if (e.message !== 'rollback-fixtures') throw e; });
    console.log('Billing checks passed');
  } finally { await client.end(); }
}
test().catch(err => { console.error(err); process.exitCode = 1; });
