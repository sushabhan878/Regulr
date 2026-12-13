/**
 * The application's database handle.
 *
 * `db` looks like one Drizzle instance everywhere, but where it connects
 * depends on the runtime:
 *
 *   Node (next dev, next start, scripts)
 *     A module singleton. A warm process reuses its pool between requests.
 *
 *   Cloudflare Workers
 *     One client per request. A Worker may not reuse a socket opened while
 *     handling another request ("Cannot perform I/O on behalf of a different
 *     request"), so a shared pool would fail on the second request. The client
 *     is created on first use and kept for the rest of that request, keyed on
 *     the request's ExecutionContext. It connects through the HYPERDRIVE
 *     binding when there is one (pooled close to the Worker, so a fresh client
 *     per request is cheap) and straight to DATABASE_URL otherwise.
 *
 * See db/driver.ts for how the driver is chosen.
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createClient, type Client, type Database } from './driver';

declare global {
  // eslint-disable-next-line no-var
  var __dbClient: Client | undefined;
}

const onWorkers =
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

/* ---------------------------------------------------------------- Node */

let nodeClient: Client | undefined;

function forNode(): Client {
  if (nodeClient) return nodeClient;
  nodeClient = global.__dbClient ?? createClient();
  if (process.env.NODE_ENV !== 'production') global.__dbClient = nodeClient;
  return nodeClient;
}

/* ------------------------------------------------------------- Workers */

type HyperdriveBinding = { connectionString: string };

const perRequest = new WeakMap<object, Client>();

function forWorker(): Client {
  const { env, ctx } = getCloudflareContext();
  let client = perRequest.get(ctx);
  if (!client) {
    const hyperdrive = (env as { HYPERDRIVE?: HyperdriveBinding }).HYPERDRIVE;
    client = createClient(hyperdrive?.connectionString ?? process.env.DATABASE_URL);
    perRequest.set(ctx, client);
  }
  return client;
}

const current = (): Client => (onWorkers ? forWorker() : forNode());

/**
 * Forwards every property to the current runtime's Drizzle instance, so call
 * sites keep writing `db.select()...` and `db.transaction(...)` unchanged.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const real = current().db;
    const value = Reflect.get(real, prop, real);
    return typeof value === 'function' ? value.bind(real) : value;
  },
});

/**
 * Release the connection. The app never calls this - a warm instance keeps
 * its pool on purpose - but a one-shot script must, or a node-postgres pool
 * holds the process open after the work is done.
 */
export const closeDb = () => (nodeClient ? nodeClient.close() : Promise.resolve());
export const dbDriver = () => current().driver;
export type { Database };
export { schema } from './driver';
