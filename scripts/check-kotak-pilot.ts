import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { checkPilot } from './kotak-pilot';

async function main() {
  const client = new Client({connectionString:process.env.DATABASE_URL});
  await client.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const {rows:[state]} = await client.query(`
      SELECT count(distinct d.id)::int AS active_devices, count(p.digest)::int AS one_rupee_alerts
      FROM regulr_observers d LEFT JOIN regulr_proofs p ON p.device_id=d.id AND p.paise=100
      WHERE d.paired_at IS NOT NULL AND d.revoked_at IS NULL`);
    console.log(state);
    if (process.argv.includes('--csv')) {
      const {KOTAK_BILLING_KEY:key} = JSON.parse(readFileSync('gateway/.dev.vars.live.json','utf8'));
      if (typeof key !== 'string' || key.length<48) throw Error();
      const result = await checkPilot(client,key,readFileSync(0,'utf8'));
      console.log('One-rupee comparison',result);
      if (result !== 'matched') process.exitCode = 2;
    }
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}
main().catch(()=>{console.error('Could not complete read-only check.');process.exitCode=1;});
