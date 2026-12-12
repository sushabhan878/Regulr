import 'dotenv/config';
import { migrate as migrateNeon } from 'drizzle-orm/neon-serverless/migrator';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { createClient } from './driver';

async function main() {
  const { db, driver, close } = createClient();
  console.log(`Running migrations (${driver} driver)...`);
  const run = driver === 'neon' ? migrateNeon : migratePg;
  // Both migrators take the same shape; the driver types differ nominally.
  await (run as typeof migratePg)(db, { migrationsFolder: './drizzle' });
  console.log('Migrations complete.');
  await close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
