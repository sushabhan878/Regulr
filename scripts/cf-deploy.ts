/**
 * Upload the built Worker:  npm run cf:deploy  (builds first)
 *
 * Does what `opennextjs-cloudflare deploy` does, minus the step that fails.
 * That command first pre-fills the R2 cache with entries made at build time,
 * through a temporary proxy Worker. From this machine every one of those
 * uploads timed out and the deploy never got past it. The pre-fill is
 * optional: the cache fills itself as guests visit. So this:
 *
 *   1. creates the D1 table revalidateTag() writes to (the one part of the
 *      pre-fill step the app actually needs), if it is not there yet;
 *   2. runs `wrangler deploy` with OPEN_NEXT_DEPLOY=1, the flag OpenNext sets
 *      itself, so Wrangler uploads directly instead of handing back to
 *      `opennextjs-cloudflare deploy`.
 *
 * Extra arguments are passed on to `wrangler deploy`.
 */
import { spawnSync } from 'node:child_process';

const WRANGLER = 'node_modules/wrangler/bin/wrangler.js';

// Kept in step with @opennextjs/cloudflare's populate-cache command.
const TAG_TABLE_SQL =
  'CREATE TABLE IF NOT EXISTS revalidations (tag TEXT NOT NULL, revalidatedAt INTEGER NOT NULL, ' +
  'stale INTEGER, expire INTEGER default NULL, UNIQUE(tag) ON CONFLICT REPLACE);';

/** `node wrangler.js ...` directly: no shell, so nothing to quote, same on every OS. */
function wrangler(args: string[], extraEnv: Record<string, string> = {}) {
  const result = spawnSync(process.execPath, [WRANGLER, ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    console.error(`\n[cf-deploy] wrangler ${args[0]} failed (exit code ${result.status}).`);
    process.exit(result.status ?? 1);
  }
}

console.log('[cf-deploy] Ensuring the cache-tag table exists in D1...');
wrangler(['d1', 'execute', 'NEXT_TAG_CACHE_D1', '--remote', '--command', TAG_TABLE_SQL]);

console.log('[cf-deploy] Uploading the Worker...');
wrangler(['deploy', ...process.argv.slice(2)], { OPEN_NEXT_DEPLOY: '1' });
