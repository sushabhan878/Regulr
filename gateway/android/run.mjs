import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomInt,randomUUID,createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {neon} from '@neondatabase/serverless';
import assert from 'node:assert/strict';
const env=JSON.parse(readFileSync(new URL('../.dev.vars.json',import.meta.url)));
const sql=neon(env.STAGE_DB);
const origin='https://regulr-youpi-staging.sushabhanmajumder878.workers.dev';
async function post(path,data,headers={'X-Stage-Key':env.STATEMENT_KEY}) {
  const response=await fetch(origin+path,{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  assert(response.ok,path+' '+response.status);
  return response.json();
}
const selector=process.argv[2];
assert(['-d','-e'].includes(selector));
const adb=(...args)=>execFileSync('adb',[selector,...args],{encoding:'utf8',timeout:15000});
assert.match(adb('shell','pm','path','studio.regulr.pilot'),/package:/);
const orderId=randomUUID();
const reference=String(randomInt(100000000000,1000000000000));
const {paymentId}=await post('/api/v1/payments',{
  orderId,amount:'1499.00',currency:'INR',metadata:{regulrMerchant:env.MERCHANT},
  returnUrl:origin.replace(new URL(origin).host,'regulr.studio')+'/api/billing/return?invoice='+orderId
},{'X-Merchant-Id':env.MERCHANT,'X-Merchant-Key':env.API_KEY,'Idempotency-Key':orderId});
const {enrollmentToken}=await post('/stage/enroll',{});
const hash=createHash('sha256').update(enrollmentToken).digest('hex');
const [device]=await sql`SELECT id FROM youpi_stage.devices WHERE token_hash=${hash}`;
async function check(query) {
  for(let i=0;i<20;i++){
    const [row]=await query();
    if(row) return;
    await wait(1000);
  }
  throw Error('Timed out waiting for staging receipt');
}
try {
  const values={merchant:env.MERCHANT,token:enrollmentToken,payment:paymentId,reference};
  const args=Object.entries(values).map(([k,v])=>{
    assert(/^[0-9a-f-]+$/.test(v));return '--es '+k+' '+v;
  });
  execFileSync('adb',[selector,'shell'],{input:'am start -S -n studio.regulr.pilot/.Pilot '+args.join(' ')+'\n',timeout:10000});
  await check(()=>sql`SELECT 1 FROM youpi_stage.receipts WHERE payment=${paymentId} AND outcome='OBSERVED_SUCCESS'`);
  console.log('Android pairing, heartbeat and signed synthetic credit delivered');
  await post('/stage/statement',{paymentId,reference,account:'regulr-simulation',amountPaise:149900});
  await check(()=>sql`SELECT 1 FROM youpi_stage.receipts WHERE payment=${paymentId} AND outcome='RECONCILED'`);
  console.log('Synthetic credit reconciled and private receiver confirmed');
} finally {
  await post('/stage/revoke',{deviceId:device.id});
  console.log('Test device revoked');
}
