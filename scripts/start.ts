/**
 * One command to run the whole thing:  npm start
 *
 * Checks the configuration, creates the tables if the database is empty,
 * seeds the demo content if there is none, then starts the dev server. Every
 * step is skipped when it has already been done, so this is safe to run every
 * day — it will never overwrite a menu you have edited.
 *
 * There is nothing to install and nothing to run alongside it: the database is
 * Neon, which is hosted, so no local Postgres and no Docker is involved.
 */
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { sql } from 'drizzle-orm';
import { createClient } from '../db/driver';

const SLUG = process.env.RESTAURANT_SLUG || 'demo';

/** Both drivers answer with { rows }, but be defensive about it. */
function rowsOf(res: unknown): Record<string, unknown>[] {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  const r = (res as { rows?: unknown }).rows;
  return Array.isArray(r) ? (r as Record<string, unknown>[]) : [];
}

/**
 * Child steps run as `node <entry>` rather than through npm or npx: the shell
 * is never involved, so there is nothing to escape and this behaves the same
 * on Windows, macOS and Linux.
 */
const TSX = 'node_modules/tsx/dist/cli.mjs';
const NEXT = 'node_modules/next/dist/bin/next';

function run(args: string[], label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${label} failed (exit code ${code}).`)),
    );
  });
}

function stop(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

async function main() {
  console.log('');

  // ---- 1. configuration ------------------------------------------------
  if (!existsSync('.env')) {
    stop('No .env file.\n  Copy the template:  cp .env.example .env');
  }
  const url = process.env.DATABASE_URL ?? '';
  if (!url || url.includes('ep-xxx') || url.includes('user:password@')) {
    stop(
      'DATABASE_URL is still the example value.\n\n' +
        '  1. Sign up at https://neon.tech and create a project (free, no card)\n' +
        '  2. Click Connect, leave "Connection pooling" on, copy the string\n' +
        '  3. Paste it into .env as DATABASE_URL\n\n' +
        '  Then run this again. `npm run doctor` explains anything else that is missing.',
    );
  }
  for (const key of ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'SESSION_SECRET'] as const) {
    if (!process.env[key]) stop(`${key} is not set in .env. Run \`npm run doctor\` for the details.`);
  }

  // ---- 2. database -----------------------------------------------------
  const client = createClient();
  try {
    await client.db.execute(sql`select 1`);
  } catch (err) {
    await client.close().catch(() => {});
    stop(
      `Cannot reach the database.\n  ${err instanceof Error ? err.message : 'unknown error'}\n\n` +
        '  Check the password inside DATABASE_URL, and that the Neon project is not deleted.',
    );
  }
  console.log(`Database reachable (${client.driver}).`);

  const hasTables =
    rowsOf(await client.db.execute(sql`select to_regclass('public.restaurants') as t`))[0]?.t !=
    null;

  let seeded = false;
  if (hasTables) {
    const rows = rowsOf(
      await client.db.execute(sql`select name from restaurants where slug = ${SLUG} limit 1`),
    );
    seeded = rows.length > 0;
    if (seeded) console.log(`Content found: "${rows[0].name}".`);
  }
  await client.close().catch(() => {});

  // ---- 3. setup --------------------------------------------------------
  // Migrations, not `drizzle-kit push`: push asks for confirmation at the
  // keyboard, which would hang an unattended start. The SQL in drizzle/ is
  // deterministic and runs silently.
  //
  // These run on every start, not only the first. Drizzle records what it has
  // applied, so an up-to-date database is a no-op, while a database created
  // before a later migration existed catches up by itself rather than failing
  // at the first query against a column that is not there yet.
  console.log(
    hasTables
      ? 'Applying any new migrations...\n'
      : 'Empty database - creating the tables...\n',
  );
  await run([TSX, 'db/migrate.ts'], 'Migrating');

  if (!seeded) {
    console.log('\nNo content yet - loading the demo restaurant...\n');
    await run([TSX, 'db/seed.ts'], 'Loading the demo content');
  }

  // The owner account: turns ADMIN_EMAIL / ADMIN_PASSWORD into a real row the
  // first time, and does nothing once any account exists.
  await run([TSX, 'scripts/ensure-owner.ts'], 'Checking the owner account');

  // ---- 4. go -----------------------------------------------------------
  const port = process.env.PORT || '3000';
  console.log(
    '\n' +
      `  Guest app   http://localhost:${port}\n` +
      `  Dashboard   http://localhost:${port}/admin   (${process.env.ADMIN_EMAIL})\n` +
      `  Health      http://localhost:${port}/api/health\n` +
      (process.env.SMS_PROVIDER && process.env.SMS_PROVIDER !== 'console'
        ? ''
        : '\n  OTP codes print here in this terminal instead of being sent by SMS.\n') +
      '\nStarting...\n',
  );
  await run([NEXT, 'dev'], 'The dev server');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
