import { Client } from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

const secret = () => randomBytes(32).toString('hex');
const url = new URL(process.env.DATABASE_URL);
const client = new Client({connectionString:url.href});
const password = secret();
await client.connect();
try {
  await client.query('BEGIN');
  await client.query("CREATE ROLE regulr_youpi_stage LOGIN NOINHERIT PASSWORD '" + password + "'");
  await client.query(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const {rows} = await client.query(`SELECT count(*)::int AS accessible FROM pg_tables
    WHERE schemaname='public' AND has_table_privilege('regulr_youpi_stage',
      format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')`);
  if (rows[0].accessible) throw Error('Role has application data access');
  url.username='regulr_youpi_stage';
  url.password=password;
  writeFileSync(new URL('./.dev.vars.json',import.meta.url),JSON.stringify({
    STAGE_DB:url.href, MERCHANT:randomUUID(), API_KEY:secret(), SIGNING_KEY:secret(),
    OBSERVER_KEY:secret(), STATEMENT_KEY:secret()
  }),{flag:'wx',mode:0o600});
  await client.query('COMMIT');
} catch (e) {
  await client.query('ROLLBACK');
  throw e;
} finally { await client.end(); }
const sql=neon(url.href);
console.log(await sql`SELECT count(*) FROM youpi_stage.sessions`);
