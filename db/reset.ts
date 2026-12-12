import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { createClient } from './driver';

/** Drops every table and enum this app owns. Destructive - dev use only. */
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset a production database.');
  }
  const { db, close } = createClient();
  console.log('Dropping schema...');
  await db.execute(sql`DROP SCHEMA public CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  console.log('Done. Run `npm run db:push && npm run db:seed`.');
  await close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
