import { Client } from 'pg';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const secrets = JSON.parse(readFileSync(new URL('./.dev.vars.json',import.meta.url)));
const url = new URL(process.env.DATABASE_URL);
const db = new Client({connectionString:url.href});
const key = randomBytes(32).toString('hex');
await db.connect();
try {
  await db.query('BEGIN');
  await db.query(readFileSync(new URL('./pilot.sql',import.meta.url),'utf8'));
  await db.query("ALTER ROLE regulr_stage_receiver LOGIN PASSWORD '"+key+"'");
  const result = await db.query(`SELECT 1 FROM pg_tables WHERE schemaname='public'
    AND has_table_privilege('regulr_stage_receiver',format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')`);
  if (result.rowCount) throw Error('Unexpected receiver privileges');
  url.username='regulr_stage_receiver';
  url.password=key;
  writeFileSync(new URL('./.dev.vars.receiver.json',import.meta.url),JSON.stringify({
    RECEIVER_DB:url.href, MERCHANT:secrets.MERCHANT, SIGNING_KEY:secrets.SIGNING_KEY
  }),{flag:'wx',mode:0o600});
  await db.query('COMMIT');
  console.log('Receiver and device schema ready');
} finally {await db.end()}
