/**
 * Setup doctor:  npm run doctor
 *
 * Checks everything a deployment needs before the app is started, and says
 * what to do about each failure. It runs without the dev server, so it is the
 * fastest way to find out whether a fresh .env is actually complete.
 *
 * It makes one call per service: `select 1` to Postgres, and one 1x1-pixel
 * upload to Cloudinary that it deletes again, because nothing short of a real
 * upload proves an API key is allowed to upload. It touches no application
 * data and never prints a secret back to you.
 */
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { platformHost } from '../lib/hostnames';
import { sql } from 'drizzle-orm';
import { createClient, isNeonUrl } from '../db/driver';

type Level = 'ok' | 'warn' | 'fail';
type Check = { level: Level; label: string; detail: string; fix?: string };

const checks: Check[] = [];
const add = (level: Level, label: string, detail: string, fix?: string) =>
  checks.push({ level, label, detail, fix });

/** Values that ship in .env.example and mean "not filled in yet". */
const PLACEHOLDERS = [
  'ep-xxx',
  'change-this-to-something-long',
  'replace-with-at-least-32-random-characters-please',
  'user:password@',
];
const isPlaceholder = (v: string) => PLACEHOLDERS.some((p) => v.includes(p));

async function main() {
  // ---- .env file -------------------------------------------------------
  if (!existsSync('.env')) {
    add(
      'fail',
      '.env',
      'missing',
      'Copy it from the template:  cp .env.example .env',
    );
    report();
    return;
  }
  add('ok', '.env', 'found');

  // ---- database --------------------------------------------------------
  const url = process.env.DATABASE_URL ?? '';
  if (!url) {
    add('fail', 'DATABASE_URL', 'not set', 'Paste your Neon connection string.');
  } else if (isPlaceholder(url)) {
    add(
      'fail',
      'DATABASE_URL',
      'still the example value',
      'Neon dashboard → your project → Connect → copy the pooled connection string.',
    );
  } else {
    const kind = isNeonUrl(url) ? 'neon' : 'postgres';
    if (kind === 'neon' && !url.includes('-pooler')) {
      add(
        'warn',
        'DATABASE_URL',
        'neon, but not the pooled host',
        'Use the connection string marked "Pooled connection" — serverless functions open a lot of short connections.',
      );
    }
    if (!/sslmode=require/.test(url) && kind === 'neon') {
      add('warn', 'DATABASE_URL', 'no sslmode=require', 'Append ?sslmode=require');
    }
    await checkDatabase(kind);
  }

  // ---- the first owner's credentials -----------------------------------
  // These two are not the dashboard's lock any more: they only seed the first
  // account. Each owner has their own password in the database after that.
  const email = process.env.ADMIN_EMAIL ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!email && !password) {
    add(
      'warn',
      'ADMIN_EMAIL',
      'not set',
      'Needed only to create the very first owner account.',
    );
  } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    add('fail', 'ADMIN_EMAIL', 'not an email address');
  } else {
    add('ok', 'ADMIN_EMAIL', email);
  }

  if (email || password) {
    if (password.length < 10 || isPlaceholder(password)) {
      add(
        'fail',
        'ADMIN_PASSWORD',
        password.length < 10 ? 'shorter than 10 characters' : 'still the example value',
        "It becomes the first owner's password, so it has to be a real one.",
      );
    } else if (password.length < 16) {
      add('warn', 'ADMIN_PASSWORD', `${password.length} characters`, 'Prefer 16 or more.');
    } else {
      add('ok', 'ADMIN_PASSWORD', `${password.length} characters`);
    }
  }

  const secret = process.env.SESSION_SECRET ?? '';
  if (secret.length < 32 || isPlaceholder(secret)) {
    add(
      'fail',
      'SESSION_SECRET',
      secret.length < 32 ? 'shorter than 32 characters' : 'still the example value',
      `Here is a fresh one:\n    SESSION_SECRET="${randomBytes(36).toString('base64')}"`,
    );
  } else {
    add('ok', 'SESSION_SECRET', `${secret.length} characters`);
  }

  // ---- images ----------------------------------------------------------
  await checkCloudinary();

  // ---- sms -------------------------------------------------------------
  checkSms();

  // ---- app url ---------------------------------------------------------
  // Web addresses. Unset is a valid, documented single-restaurant setup, so
  // it is reported rather than failed.
  const platform = (process.env.PLATFORM_DOMAIN ?? '').trim();
  const pattern = (process.env.HOST_PATTERN ?? 'flat').trim();
  if (!platform) {
    add(
      'warn',
      'PLATFORM_DOMAIN',
      'not set - serving one restaurant',
      'Set it to give every restaurant its own menu and admin addresses.',
    );
  } else if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(platform)) {
    add('fail', 'PLATFORM_DOMAIN', `"${platform}" is not a domain name`);
  } else {
    const slug = process.env.RESTAURANT_SLUG || 'demo';
    const menu = platformHost(slug, 'menu', pattern as 'flat', platform);
    add('ok', 'PLATFORM_DOMAIN', `${platform} (${pattern}) - e.g. ${menu}`);
    if (pattern === 'nested') {
      add(
        'warn',
        'HOST_PATTERN',
        'nested needs a wildcard certificate per restaurant',
        "Let's Encrypt will not issue *.*.domain. Use flat or sub unless you have a certificate manager that can.",
      );
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  if (!appUrl) {
    add('warn', 'NEXT_PUBLIC_APP_URL', 'not set', 'Defaults to http://localhost:3000.');
  } else if (/localhost/.test(appUrl) && process.env.NODE_ENV === 'production') {
    add(
      'fail',
      'NEXT_PUBLIC_APP_URL',
      'localhost in a production build',
      'Every table QR code encodes this URL. Set it to your real domain before printing them.',
    );
  } else {
    add('ok', 'NEXT_PUBLIC_APP_URL', appUrl);
  }

  await closeConnections();
  report();
}

async function checkDatabase(kind: string) {
  let client;
  try {
    client = createClient();
  } catch (err) {
    add('fail', 'database', err instanceof Error ? err.message : 'cannot create client');
    return;
  }

  try {
    await client.db.execute(sql`select 1`);
    add('ok', 'database', `reachable (${kind} driver)`);
  } catch (err) {
    add(
      'fail',
      'database',
      `cannot connect — ${err instanceof Error ? err.message : 'unknown error'}`,
      'Check the password in the string, and that the Neon project is not suspended.',
    );
    await client.close().catch(() => {});
    return;
  }

  // Schema and seed state. A missing table is the normal state before the
  // first push, so it is reported as a next step rather than as a failure.
  try {
    const slug = process.env.RESTAURANT_SLUG || 'demo';
    const res = await client.db.execute(
      sql`select name from restaurants where slug = ${slug} limit 1`,
    );
    const rows = (res as unknown as { rows?: { name: string }[] }).rows ?? [];
    if (rows.length > 0) {
      add('ok', 'schema', `seeded — "${rows[0].name}" (slug ${slug})`);
    } else {
      add(
        'warn',
        'schema',
        `tables exist but no restaurant with slug "${slug}"`,
        'Run:  npm run db:seed',
      );
    }
  } catch {
    add('warn', 'schema', 'tables not created yet', 'Run:  npm run setup');
  }

  // Owner accounts. Until one exists, ADMIN_EMAIL / ADMIN_PASSWORD are the way
  // in; after that they are unused, and a long-lived password sitting in a file
  // is worth removing.
  try {
    const res = await client.db.execute(
      sql`select count(*)::int as n, count(*) filter (where is_platform_admin)::int as admins from users`,
    );
    const row = ((res as unknown as { rows?: { n: number; admins: number }[] }).rows ?? [])[0];
    const n = row?.n ?? 0;
    if (n === 0) {
      add(
        'warn',
        'accounts',
        'no owner account yet',
        'Run:  npm run db:owner   (creates one from ADMIN_EMAIL / ADMIN_PASSWORD)',
      );
    } else {
      add(
        'ok',
        'accounts',
        `${n} account${n === 1 ? '' : 's'}, ${row?.admins ?? 0} platform admin`,
      );
    }
  } catch {
    add('warn', 'accounts', 'users table not created yet', 'Run:  npm run db:migrate');
  }

  await client.close().catch(() => {});
}

/**
 * Cloudinary.
 *
 * A /ping is not enough, and finding that out is what prompted this. Ping only
 * proves the key and secret authenticate. Cloudinary keys can be permission
 * scoped, and a key with no "create" right pings happily, lists images happily,
 * and then refuses every upload - so the doctor said uploads were ready while
 * every photo an owner picked failed. The only way to know is to upload.
 *
 * So this uploads one 1x1 pixel and removes it again. It is the single write
 * the doctor makes. The public_id is fixed and overwrite is on, so running it a
 * hundred times touches the same one object rather than littering the account;
 * if the delete is refused too, that leaves exactly one 70-byte image in a
 * folder named after this check, and the report says so.
 */
async function checkCloudinary() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;

  if (!cloud && !key && !secret) {
    add(
      'warn',
      'cloudinary',
      'not configured',
      'Optional, but menu photos cannot be uploaded without it.',
    );
    return;
  }
  if (!cloud || !key || !secret) {
    add(
      'fail',
      'cloudinary',
      'partly configured',
      'All three of CLOUDINARY_CLOUD_NAME, _API_KEY and _API_SECRET are needed.',
    );
    return;
  }

  const FOLDER = 'restaurant/_doctor';
  const NAME = 'permission-probe';
  const sign = (params: Record<string, string | number>) =>
    createHash('sha1')
      .update(
        Object.keys(params)
          .sort()
          .map((k) => `${k}=${params[k]}`)
          .join('&') + secret,
      )
      .digest('hex');

  // The smallest valid PNG: one transparent pixel.
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8' +
      'z8AAAwAB/gFvlAEDAAAAAElFTkSuQmCC',
    'base64',
  );

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const params = {
      folder: FOLDER,
      overwrite: 'true',
      public_id: NAME,
      timestamp,
    };

    const form = new FormData();
    form.set('file', new Blob([pixel], { type: 'image/png' }), 'probe.png');
    form.set('api_key', key);
    for (const [k, v] of Object.entries(params)) form.set(k, String(v));
    form.set('signature', sign(params));

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
      { method: 'POST', body: form },
    );
    const body = (await res.json().catch(() => ({}))) as {
      public_id?: string;
      error?: { message?: string };
    };

    if (res.ok && body.public_id) {
      const left = await cloudinaryDestroy(cloud, key, secret, sign, body.public_id);
      add(
        'ok',
        'cloudinary',
        `signed uploads working (cloud "${cloud}")`,
        left
          ? `Could not remove the probe image: delete ${body.public_id} by hand.`
          : undefined,
      );
      return;
    }

    const message = (body.error?.message ?? `HTTP ${res.status}`)
      // Cloudinary prefixes messages with an environment id; it is noise here.
      .replace(/^\[prodenv:[0-9a-f]+\]\s*/, '');

    if (res.status === 401) {
      add(
        'fail',
        'cloudinary',
        'credentials rejected',
        'Copy the API key and secret again from Cloudinary → Settings → API Keys.',
      );
    } else if (res.status === 403) {
      add(
        'fail',
        'cloudinary',
        'this API key may not upload',
        'The key and secret are valid but the key is permission scoped: ' +
          `Cloudinary said ${JSON.stringify(message)}. ` +
          'In Cloudinary → Settings → API Keys, give this key upload ' +
          '(create) permission, or switch to a key with full access and put ' +
          'that pair in .env.',
      );
    } else if (/signature/i.test(message)) {
      add(
        'fail',
        'cloudinary',
        'signature rejected',
        'The API secret does not match the key. Copy both again from the same row.',
      );
    } else {
      add('warn', 'cloudinary', `upload refused: ${message}`);
    }
  } catch {
    add('warn', 'cloudinary', 'could not reach the API', 'Network issue, not a config error.');
  }
}

/** Removes the probe image. Returns true if it is still there. */
async function cloudinaryDestroy(
  cloud: string,
  key: string,
  secret: string,
  sign: (p: Record<string, string | number>) => string,
  publicId: string,
): Promise<boolean> {
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const form = new FormData();
    form.set('api_key', key);
    form.set('public_id', publicId);
    form.set('timestamp', String(timestamp));
    form.set('signature', sign({ public_id: publicId, timestamp }));
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloud}/image/destroy`,
      { method: 'POST', body: form },
    );
    const body = (await res.json().catch(() => ({}))) as { result?: string };
    return body.result !== 'ok';
  } catch {
    return true;
  }
}

function checkSms() {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();
  const need = (name: string) => !!process.env[name];

  if (provider === 'console') {
    // In a production build this is not a missing nicety, it is the guest login
    // left open: no SMS goes out, so the only way anyone signs in is a code the
    // server prints. Nothing verifies that the person holds the number.
    if (process.env.NODE_ENV === 'production') {
      add(
        'fail',
        'sms',
        'console provider in a production build',
        'No SMS is sent, so no guest can receive a code and nothing proves a ' +
          'mobile number belongs to whoever typed it. Set SMS_PROVIDER (twilio, ' +
          'msg91, ...) and its credentials before taking real orders.',
      );
      return;
    }
    add(
      'warn',
      'sms',
      'console provider',
      'Fine for development: OTP codes print to the server log. Real guests cannot receive them.',
    );
    return;
  }
  const missing: string[] = [];
  if (provider === 'twilio') {
    for (const k of ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER']) {
      if (!need(k)) missing.push(k);
    }
  } else {
    if (!need('SMS_PROVIDER_KEY')) missing.push('SMS_PROVIDER_KEY');
    if (provider === 'msg91' && !need('SMS_TEMPLATE_ID')) missing.push('SMS_TEMPLATE_ID');
    if (!need('SMS_SENDER_ID')) {
      add('warn', 'sms', `${provider}: no SMS_SENDER_ID`, 'Indian routes usually require a DLT-approved sender id.');
    }
  }
  if (missing.length > 0) {
    add('fail', 'sms', `${provider}: missing ${missing.join(', ')}`);
  } else {
    add('ok', 'sms', provider);
  }
}

function report() {
  const mark = { ok: '  ok  ', warn: ' warn ', fail: ' FAIL ' };
  console.log('\nSetup doctor\n');
  for (const c of checks) {
    console.log(`[${mark[c.level]}] ${c.label.padEnd(20)} ${c.detail}`);
    if (c.fix) console.log(`           → ${c.fix.replace(/\n/g, '\n           ')}`);
  }

  const fails = checks.filter((c) => c.level === 'fail').length;
  const warns = checks.filter((c) => c.level === 'warn').length;
  console.log('');
  if (fails > 0) {
    console.log(`${fails} blocking problem${fails === 1 ? '' : 's'}, ${warns} warning${warns === 1 ? '' : 's'}. Fix the FAIL lines and run again.`);
    // Not process.exit(1): fetch leaves a pooled keep-alive socket behind, and
    // tearing the process down on top of it trips a libuv assertion on Windows
    // that prints over the report. Setting the code lets Node close its own
    // handles first; closeConnections() below means that is immediate.
    process.exitCode = 1;
    return;
  }
  console.log(
    warns > 0
      ? `Ready to run, with ${warns} optional thing${warns === 1 ? '' : 's'} unset. Start it with:  npm start`
      : 'Everything is configured. Start it with:  npm start',
  );
}

/**
 * Hangs up the keep-alive sockets `fetch` pooled.
 *
 * Node's fetch holds a connection open for a few seconds after the last
 * response, so a script that is otherwise finished either waits for that or is
 * killed on top of a live handle - and on Windows the second one trips a libuv
 * assertion that prints after the report and reads like a crash. Closing the
 * dispatcher ends the run cleanly and at once. There is no public API for it,
 * hence the symbol; if a later Node renames it this does nothing, and the only
 * cost is the wait it was there to avoid.
 */
async function closeConnections(): Promise<void> {
  const pool = (
    globalThis as unknown as Record<symbol, { close?: () => Promise<void> }>
  )[Symbol.for('undici.globalDispatcher.1')];
  try {
    await pool?.close?.();
  } catch {
    // Nothing to do: we are on our way out either way.
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
