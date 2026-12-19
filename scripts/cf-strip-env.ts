/**
 * Keep local secrets out of the deployed Worker.
 *
 * `opennextjs-cloudflare build` copies every value from .env, .env.local and
 * .env.<mode> into .open-next/cloudflare/next-env.mjs, which is bundled into
 * the Worker and used as a fallback for any variable that is not set on
 * Cloudflare. Built on a laptop, that means the local DATABASE_URL,
 * SESSION_SECRET and ADMIN_PASSWORD ship inside the Worker's code, and a
 * secret forgotten in production silently takes the development value.
 *
 * This runs straight after that build (npm run cf:build) and rewrites the
 * file to keep only NEXT_PUBLIC_* values, which are public by definition and
 * already inlined into the pages. Everything else must come from
 * `wrangler secret put` / "vars" in wrangler.jsonc - and locally, from .env,
 * which `wrangler dev` reads on its own without bundling it.
 */
import { existsSync, readFileSync, writeFileSync, unlinkSync, lstatSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const FILE = path.join(process.cwd(), '.open-next', 'cloudflare', 'next-env.mjs');

async function main() {
  if (!existsSync(FILE)) {
    throw new Error(`${FILE} not found - run "opennextjs-cloudflare build" first.`);
  }

  // OpenNext also copies Next's standalone environment files alongside the
  // server handler. Worker secrets supply these values at runtime.
  const server = path.resolve('.open-next/server-functions/default');
  for (const name of ['.env', '.env.production', '.env.local', '.env.production.local']) {
    const copy = path.join(server, name);
    if (!existsSync(copy)) continue;
    if (!lstatSync(copy).isFile()) throw new Error('Unexpected environment file type');
    unlinkSync(copy);
  }

  // Import a copy under a unique URL so a cached module is never read.
  const mod = (await import(`${pathToFileURL(FILE).href}?t=${Date.now()}`)) as Record<
    string,
    Record<string, string>
  >;

  let removed = 0;
  const out = Object.entries(mod)
    .map(([mode, vars]) => {
      const kept: Record<string, string> = {};
      for (const [key, value] of Object.entries(vars ?? {})) {
        if (key.startsWith('NEXT_PUBLIC_')) kept[key] = value;
        else removed++;
      }
      return `export const ${mode} = ${JSON.stringify(kept)};\n`;
    })
    .join('');

  writeFileSync(FILE, out);

  // Fail loudly if the rewrite did not take, rather than deploying secrets.
  const check = readFileSync(FILE, 'utf8');
  if (/DATABASE_URL|SESSION_SECRET|ADMIN_PASSWORD|_SECRET|_TOKEN/.test(check)) {
    throw new Error('next-env.mjs still contains secret-looking keys; refusing to continue.');
  }

  // eslint-disable-next-line no-console
  console.log(`[cf-strip-env] removed ${removed} non-public value(s) from the Worker bundle.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
