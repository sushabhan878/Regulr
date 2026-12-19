// Run with node --import tsx scripts/test-paid-signup.cjs
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {drizzle}=require('drizzle-orm/node-postgres');
require('dotenv').config();
const schema=require('../db/schema');
const client=new Client({connectionString:process.env.DATABASE_URL});
async function test(){
  await client.connect();
  try {
    await drizzle(client,{schema}).transaction(async db=>{
      await client.query('SET LOCAL search_path TO pg_temp, pg_catalog');
      for(const table of ['restaurants','users','memberships','signups','audit_log','password_tokens','regulr_onboarding','regulr_invoices','regulr_observers','regulr_proofs']){
        await client.query('CREATE TEMP TABLE '+table+' (LIKE public.'+table+' INCLUDING DEFAULTS INCLUDING INDEXES INCLUDING CONSTRAINTS)');
      }
      global.__dbClient={db,driver:'postgres',close:async()=>{}};
      const cache=require('next/cache');
      cache.revalidateTag=()=>{};
      process.env.RESEND_API_KEY='fixture';
      let sent=0;
      global.fetch=async(url,opts)=>{
        assert.equal(String(url),'https://api.resend.com/emails');
        assert.match(opts.body,/test@example.invalid/);
        sent++;
        return new Response('{}');
      };
      const {reserveAutomatic,acceptCredit}=require('../lib/billing/automatic');
      const {finishSignup}=require('../lib/billing/fulfil');
      const deviceId=randomUUID();
      await client.query("INSERT INTO regulr_observers(id,issued_by,code_hash,paired_at,auto_on,auto_seen) VALUES($1,$1,'fixture',now(),true,now())",[deviceId]);
      const details={restaurantName:'Fixture Cafe',ownerName:'Fixture',phone:'1234567890',email:'test@example.invalid'};
      const plan=process.argv.includes('--monthly')?'monthly':'lifetime';
      const subject={details,token:randomUUID()};
      const {invoice}=await reserveAutomatic(subject,plan,db);
      assert(invoice);
      assert.equal(invoice.amount_paise,plan==='monthly'?149900:1999900);
      assert.equal((await reserveAutomatic(subject,plan,db)).invoice.id,invoice.id);
      await finishSignup(invoice.id);
      assert.equal((await client.query('SELECT id FROM users')).rowCount,0);
      const proof={deviceId,paise:invoice.amount_paise,digest:'f'.repeat(64),sentAt:Date.now()+10000};
      for(let i=0;i<2;i++){
        const match=await acceptCredit(proof,db);
        assert.equal(match.id,invoice.id);
        await finishSignup(match.id);
      }
      assert.equal(sent,1);
      for(const table of ['restaurants','users','memberships','signups','audit_log','password_tokens']){
        assert.equal((await client.query('SELECT 1 FROM '+table)).rowCount,1,table);
      }
      assert.equal((await client.query("SELECT 1 FROM regulr_invoices WHERE status='VERIFIED' AND restaurant_id IS NOT NULL")).rowCount,1);
      throw Error('rollback-fixtures');
    }).catch(e=>{if(e.message!=='rollback-fixtures') throw e;});
    console.log('Paid signup and duplicate handling passed');
  }finally{await client.end();}
}
test().catch(e=>{console.error(e.message,e.cause?.message);process.exitCode=1;});
