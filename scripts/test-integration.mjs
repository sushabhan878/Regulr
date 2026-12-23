import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';

const databaseUrl = new URL(process.env.REGULR_TEST_DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:5432/regulr_test');
assert.ok(['127.0.0.1', 'localhost'].includes(databaseUrl.hostname) && databaseUrl.pathname === '/regulr_test',
  'Use a dedicated local database named regulr_test.');

const port = Number(process.env.REGULR_TEST_PORT ?? 3417);
const domain = 'regulr.test';
const suffix = randomUUID().slice(0, 8);
const testIp = `198.18.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}`;
const env = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: databaseUrl.toString(),
  SESSION_SECRET: `integration-${randomUUID()}-${randomUUID()}`,
  NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${port}`,
  PLATFORM_DOMAIN: domain,
  HOST_PATTERN: 'flat',
  ADMIN_EMAIL: `operator-${suffix}@example.test`,
  ADMIN_PASSWORD: 'Test-operator-42',
  RESEND_API_KEY: '',
  KOTAK_CHECKOUT: 'enabled',
  KOTAK_BILLING_KEY: randomUUID() + randomUUID(),
  KOTAK_VPA: 'fixture@example',
  KOTAK_PAYEE: 'Integration Test',
  KOTAK_ACCOUNT_SUFFIX: '0000',
  NEXT_TELEMETRY_DISABLED: '1',
};

const migrate = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'db/migrate.ts'], { env, stdio: 'inherit' });
assert.equal(migrate.status, 0, 'Database migrations must apply to the test database.');

const db = new pg.Pool({ connectionString: databaseUrl.toString() });
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-H', '127.0.0.1', '-p', String(port)], { env });
const serverStopped = new Promise((resolve) => server.once('exit', resolve));
let output = '';
server.stdout.on('data', (chunk) => { output += chunk; });
server.stderr.on('data', (chunk) => { output += chunk; });

function request(host, path, { method = 'GET', data, cookie, key } = {}) {
  return new Promise((resolve, reject) => {
    const body = data === undefined ? undefined : JSON.stringify(data);
    const req = http.request({
      hostname: '127.0.0.1', port, path, method,
      headers: {
        host,
        'x-forwarded-for': testIp,
        ...(body ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}),
        ...(cookie ? { cookie } : {}),
        ...(key ? { 'idempotency-key': key } : {}),
      },
      timeout: 45_000,
    }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (part) => { raw += part; });
      res.on('end', () => {
        let data;
        try { data = JSON.parse(raw); } catch { data = raw; }
        const cookie = (res.headers['set-cookie'] ?? []).map((value) => value.split(';')[0]).join('; ');
        resolve({ status: res.statusCode, data, cookie });
      });
    });
    req.on('timeout', () => req.destroy(new Error(`Timed out requesting ${path}`)));
    req.on('error', reject);
    req.end(body);
  });
}

function expectStatus(response, expected) {
  const message = typeof response.data === 'string' ? response.data.slice(0, 120) : JSON.stringify(response.data);
  assert.equal(response.status, expected, message);
  return response.data;
}

async function waitUntilReady() {
  for (let step = 0; step < 100; step++) {
    if (server.exitCode !== null) throw new Error('Next.js stopped during startup.');
    const response = await request(domain, '/api/health').catch(() => null);
    if (response) return expectStatus(response, 200);
    await delay(300);
  }
  throw new Error('Next.js did not start.');
}

const rows = async (query, params) => (await db.query(query, params)).rows;

async function readSetupUrl() {
  for (let step = 0; step < 40; step++) {
    const match = output.match(/Choose your password: (http:\/\/[^\s]+)/);
    if (match) return new URL(match[1]);
    await delay(50);
  }
  throw new Error('The welcome email did not contain a password setup link.');
}

try {
  await waitUntilReady();
  const slug = `smoke-${suffix}`;
  const otherSlug = `other-${suffix}`;
  const [restaurant, other] = await rows('insert into restaurants (slug, name) values ($1, $1), ($2, $2) returning id', [slug, otherSlug]);
  const [category] = await rows('insert into categories (restaurant_id, name) values ($1, $2) returning id', [restaurant.id, 'Lunch']);
  const [item] = await rows('insert into menu_items (restaurant_id, category_id, name, price) values ($1, $2, $3, 499) returning id', [restaurant.id, category.id, 'Thali']);
  const tableToken = randomUUID();
  await rows('insert into tables (restaurant_id, number, qr_token, is_active) values ($1, 1, $2, false)', [restaurant.id, tableToken]);

  const menu = `menu-${slug}.${domain}`;
  const mobile = `9${String(parseInt(suffix, 16)).padStart(9, '0').slice(-9)}`;
  const email = `guest-${suffix}@example.test`;
  const sent = expectStatus(await request(menu, '/api/otp/send', { method: 'POST', data: { mobile, email } }), 200);
  const verify = () => request(menu, '/api/otp/verify', {
    method: 'POST', data: { mobile, code: sent.devCode, name: 'Test Guest', consent: true },
  });
  const verifications = await Promise.all([verify(), verify()]);
  assert.deepEqual(verifications.map(({ status }) => status).sort(), [200, 400]);
  const cookie = verifications.find(({ status }) => status === 200).cookie;
  const [customer] = await rows('select id, marketing_consent from customers where email = $1', [email]);
  assert.equal(customer.marketing_consent, false);

  const cart = { items: [{ menuItemId: item.id, quantity: 2, note: 'Guest instruction' }], note: 'Guest note' };
  await rows('update categories set is_active = false where id = $1', [category.id]);
  const quote = expectStatus(await request(menu, '/api/quote', { method: 'POST', data: cart }), 200);
  assert.deepEqual(quote.missing, [item.id]);
  expectStatus(await request(menu, '/api/orders', { method: 'POST', cookie, data: cart }), 400);
  await rows('update categories set is_active = true where id = $1', [category.id]);
  expectStatus(await request(menu, '/api/orders', { method: 'POST', cookie, data: { ...cart, tableToken } }), 400);
  await rows('update tables set is_active = true where qr_token = $1', [tableToken]);

  const key = randomUUID();
  const checkout = () => request(menu, '/api/orders', { method: 'POST', data: { ...cart, tableToken }, cookie, key });
  const orders = await Promise.all([checkout(), checkout()]);
  assert.deepEqual(orders.map(({ status }) => status).sort(), [200, 201]);
  assert.equal(orders[0].data.id, orders[1].data.id);
  assert.equal(orders[0].data.total, 998);
  assert.equal(orders[0].data.tableNumber, 1);
  const orderId = orders[0].data.id;
  const [stored] = await rows('select count(*)::int as count from orders where customer_id = $1', [customer.id]);
  assert.equal(stored.count, 1);
  expectStatus(await request(menu, '/api/orders', { method: 'POST', data: cart, cookie, key }), 409);
  expectStatus(await request(`menu-${otherSlug}.${domain}`, `/api/orders/${orderId}`, { cookie }), 404);
  expectStatus(await request(menu, '/api/orders/invalid-id', { cookie }), 404);

  const ownerEmail = `owner-${suffix}@example.test`;
  const signup = { restaurantName: `Harbor ${suffix}`, ownerName: 'Test Owner', email: ownerEmail, phone: mobile };
  expectStatus(await request(domain, '/api/signup', { method: 'POST', data: signup }), 400);
  const attempt = { ...signup, plan: 'monthly', token: randomUUID() };
  const observer = randomUUID();
  await rows(`insert into regulr_observers(id, issued_by, code_hash, paired_at, auto_on, auto_seen)
    values ($1, $1, $2, now(), true, now())`, [observer, suffix]);
  const start = () => request(domain, '/api/signup', { method: 'POST', data: attempt });
  const invoice = expectStatus(await start(), 200);
  assert.ok(invoice.id && invoice.qr);
  assert.equal(invoice.vpa, env.KOTAK_VPA);
  assert.equal(expectStatus(await start(), 200).id, invoice.id);
  const status = () => request(domain, '/api/signup/status', {
    method: 'POST', data: { token: attempt.token },
  });
  assert.equal(expectStatus(await status(), 200).status, 'PENDING');
  assert.equal((await rows('select id from users where email = $1', [ownerEmail])).length, 0);

  // Simulate the receiver's committed credit in regulr_test. The billing suite
  // exercises payment matching separately. Polling must finish the signup.
  const credited = await rows(`update regulr_invoices set status='OBSERVED_SUCCESS', payment_id=id::text
    where id=$1 and auto_device=$2 and status='PENDING' returning id`, [invoice.id, observer]);
  assert.equal(credited.length, 1);
  expectStatus(await status(), 200);
  assert.equal(expectStatus(await status(), 200).status, 'created');
  const setup = await readSetupUrl();
  const [owner] = await rows('select id, password_hash from users where email = $1', [ownerEmail]);
  assert.equal(owner.password_hash, 'unset');
  const setPassword = () => request(setup.hostname, '/api/admin/set-password', {
    method: 'POST', data: { token: setup.searchParams.get('token'), password: 'Test-owner-42' },
  });
  const setups = await Promise.all([setPassword(), setPassword()]);
  assert.deepEqual(setups.map(({ status }) => status).sort(), [200, 410]);
  const signIn = await request(setup.hostname, '/api/admin/login', {
    method: 'POST', data: { email: ownerEmail, password: 'Test-owner-42' },
  });
  expectStatus(signIn, 200);

  const staffEmail = `staff-${suffix}@example.test`;
  const [staff] = await rows('insert into users (email, password_hash) values ($1, $2) returning id', [staffEmail, 'existing-hash']);
  const [outlet] = await rows('select restaurant_id from memberships where user_id = $1', [owner.id]);
  const [staffMembership] = await rows('insert into memberships (restaurant_id, user_id, role) values ($1, $3, $4), ($2, $3, $4) returning id', [outlet.restaurant_id, other.id, staff.id, 'staff']);
  expectStatus(await request(setup.hostname, `/api/admin/team/${staffMembership.id}/password`, {
    method: 'POST', cookie: signIn.cookie, data: { password: 'Ignored-password-42' },
  }), 200);
  const [staffAccount] = await rows('select password_hash from users where id = $1', [staff.id]);
  assert.equal(staffAccount.password_hash, 'existing-hash');

  await rows('insert into memberships (restaurant_id, user_id, role) values ($1, $2, $3)', [restaurant.id, owner.id, 'owner']);
  const admin = `admin-${slug}.${domain}`;
  const restaurantLogin = await request(admin, '/api/admin/login', {
    method: 'POST', data: { email: ownerEmail, password: 'Test-owner-42' },
  });
  expectStatus(restaurantLogin, 200);
  const eraseCustomer = () => request(admin, `/api/admin/customers/${customer.id}`, {
    method: 'DELETE', cookie: restaurantLogin.cookie,
  });
  const updateStatus = (status) => request(admin, `/api/admin/orders/${orderId}`, {
    method: 'PUT', cookie: restaurantLogin.cookie, data: { status },
  });
  expectStatus(await eraseCustomer(), 409);
  expectStatus(await updateStatus('served'), 409);
  for (const status of ['preparing', 'ready', 'served', 'served']) {
    expectStatus(await updateStatus(status), 200);
  }
  expectStatus(await updateStatus('cancelled'), 409);
  expectStatus(await eraseCustomer(), 200);
  const [retained] = await rows('select customer_id, total, note, checkout_key from orders where id = $1', [orderId]);
  assert.deepEqual(retained, { customer_id: null, total: 998, note: null, checkout_key: null });
  const [line] = await rows('select note, quantity from order_items where order_id = $1', [orderId]);
  assert.deepEqual(line, { note: null, quantity: 2 });
  assert.equal((await rows('select id from customers where id = $1', [customer.id])).length, 0);

  console.log('Integration checks passed for guest verification, ordering, tenant isolation, signup, team recovery and customer erasure.');
} catch (error) {
  console.error(output);
  throw error;
} finally {
  server.kill();
  await Promise.race([serverStopped, delay(2000, undefined, { ref: false })]);
  await db.end();
}
