import { neon } from '@neondatabase/serverless';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { randomUUID, randomInt } from 'node:crypto';
import assert from 'node:assert/strict';

const env = JSON.parse(readFileSync(new URL('./.dev.vars.json',import.meta.url)));
const origin = 'https://regulr-youpi-staging.sushabhanmajumder878.workers.dev';
async function post(path,data,headers,status=200) {
  const response = await fetch(origin+path,{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  assert.equal(response.status,status,path+' returned '+response.status);
  return response.json();
}
const observer = {'X-Stage-Key':env.OBSERVER_KEY};
const bank = {'X-Stage-Key':env.STATEMENT_KEY};
const simulate = (path,e,headers,status) => post('/stage/'+path,e,headers,status);
const create = (orderId,amount,status=201,metadata={}) => post('/api/v1/payments',{
  orderId,amount,currency:'INR',metadata:{regulrMerchant:env.MERCHANT,...metadata},
  returnUrl:'https://regulr.studio/api/billing/return?invoice='+orderId
},{'X-Merchant-Id':env.MERCHANT,'X-Merchant-Key':env.API_KEY,'Idempotency-Key':orderId},status);
await post('/api/v1/payments',{}, {},401);
const order = randomUUID();
const [a,b] = await Promise.all([create(order,'1499.00'),create(order,'1499.00')]);
assert.equal(a.paymentId,b.paymentId);
assert.equal(a.amountPaise,'149900');
assert.equal(a.checkoutUrl,origin+'/checkout/'+a.paymentId);
await create(order,'19999.00',409);
await create(randomUUID(),'1.00',400);
const lifetime = await create(randomUUID(),'19999.00');
assert.equal(lifetime.amountPaise,'1999900');
const page = async () => (await fetch(a.checkoutUrl,{redirect:'error'})).text();
assert.match(await page(),/INITIATED/);
const e = {paymentId:a.paymentId,reference:String(randomInt(100000000000,1000000000000)),
  account:'regulr-simulation',amountPaise:149900};
await simulate('statement',e,bank,409);
await simulate('observation',e,bank,401);
await simulate('observation',e,observer);
await simulate('observation',{...e,paymentId:lifetime.paymentId,amountPaise:1999900},observer,409);
await simulate('statement',{...e,amountPaise:149901},bank,409);
await simulate('statement',{...e,reference:'000000000000'},bank,409);
assert.match(await page(),/OBSERVED SUCCESS/);
await simulate('statement',e,bank);
await simulate('statement',e,bank);
assert.match(await page(),/RECONCILED/);

const sql=neon(env.STAGE_DB);
async function delivered(id) {
  for(let i=0;i<12;i++) {
    const rows=await sql`SELECT r.outcome FROM youpi_stage.receipts r JOIN youpi_stage.outbox o
      ON r.delivery=o.id WHERE r.payment=${id} AND o.delivered IS NOT NULL ORDER BY r.outcome`;
    if(rows.length===2) {
      assert.deepEqual(rows.map(x=>x.outcome),['OBSERVED_SUCCESS','RECONCILED']);
      return;
    }
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  assert.fail('No automatic delivery for '+id);
}
await delivered(a.paymentId);
assert.match(await page(),/<svg/);
const enrollment=await simulate('enroll',{},{...bank,'X-Enrollment-Mode':'manual'});
const pair='/api/v1/pollers/android/pair';
const device=await post(pair,enrollment,{});
await post(pair,enrollment,{},401);
const deviceHeaders={'X-Device-Id':device.deviceId};
await post('/api/v1/pollers/android/heartbeat',{deviceId:device.deviceId,timestamp:Date.now()},deviceHeaders);
const reference=String(randomInt(100000000000,1000000000000));
const sms={deviceId:device.deviceId,sender:'REGULR-TEST',timestamp:Date.now(),
  body:'INR 19999.00 credited UTR '+reference+' order '+lifetime.paymentId};
const signed={...deviceHeaders,'X-Timestamp':String(sms.timestamp),
  'X-Signature':createHmac('sha256',device.signingKey).update(JSON.stringify(sms)+':'+sms.timestamp).digest('hex')};
const endpoint='/api/v1/observers/sms';
await post(endpoint,{...sms,body:'changed'},signed,401);
await post(endpoint,sms,signed);
await post(endpoint,sms,signed);
const proofSession=await create(randomUUID(),'1499.00',201,{proofMode:'test'});
const rrn=String(randomInt(100000000000,1000000000000));
const signProof=v=>createHmac('sha256',device.signingKey).update(v).digest('hex');
const proof={deviceId:device.deviceId,timestamp:Date.now(),paise:149900,digest:signProof('test:'+rrn),simulated:true};
const auth={...deviceHeaders,'X-Timestamp':String(proof.timestamp),'X-Signature':signProof(JSON.stringify(proof)+':'+proof.timestamp)};
await post('/stage/credit',{...proof,paise:100},auth,401);
await post('/stage/credit',proof,auth);
await post('/stage/credit',proof,auth);
const claim={deviceId:device.deviceId,paymentId:proofSession.paymentId,reference:rrn,simulated:true};
await simulate('match',{...claim,reference:'000000000000'},bank,409);
await simulate('match',{...claim,simulated:false},bank,409);
await simulate('match',claim,bank);
assert.match(await (await fetch(proofSession.checkoutUrl)).text(),/OBSERVED SUCCESS/);
assert.equal((await csv('regulr-simulation,'+rrn+',19999.00')).reconciled,0);
assert.equal((await csv('regulr-simulation,'+rrn+',1499.00')).reconciled,1);
assert.equal((await csv('regulr-simulation,'+rrn+',1499.00')).reconciled,0);
await delivered(proofSession.paymentId);
console.log('Protected synthetic reference test passed');
await simulate('revoke',{deviceId:device.deviceId},bank);
await post(endpoint,sms,signed,401);
async function csv(lines,status=200,header='account,reference,credit_inr') {
  const result=await fetch(origin+'/stage/statement.csv',{method:'POST',redirect:'error',
    headers:{...bank,'Content-Type':'text/csv'},body:header+'\r\n'+lines});
  assert.equal(result.status,status);
  return result.json();
}
const line='regulr-simulation,'+reference+',19999.00';
await csv(line+'\n'+line,422);
assert.equal((await csv(line.replace('19999.00','1499.00'))).reconciled,0);
const header='Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr';
const kotak='1,19-Dec-26,19-Dec-26,"UPI/Test, payment/SBIN/'+reference+'/Test",UPI-10000000001,19999,Cr,"23,000.00",Dr';
const debit=await csv(kotak.replace(',Cr,',',Dr,').replace(/Dr$/,'Cr'),200,header);
assert.equal(debit.debits,1);
assert.equal(debit.reconciled,0);
assert.equal((await csv(kotak.replace(reference,'').replace('UPI-10000000001',reference),200,header)).review,1);
assert.equal((await csv(kotak,200,header)).reconciled,1);
assert.equal((await csv(line)).reconciled,0);
await delivered(lifetime.paymentId);
console.log('Both checkout sessions delivered and reconciled',lifetime.checkoutUrl);
// Simulate lost acknowledgement for this synthetic payment alone.
await sql`UPDATE youpi_stage.outbox SET delivered=NULL,due=now()
  WHERE payment=${lifetime.paymentId} AND outcome='RECONCILED'`;
await simulate('drain',{},bank);
await delivered(lifetime.paymentId);
const [retried]=await sql`SELECT attempts FROM youpi_stage.outbox
  WHERE payment=${lifetime.paymentId} AND outcome='RECONCILED'`;
assert(retried.attempts>=2);
console.log('Receiver accepted a retry without adding another receipt');
