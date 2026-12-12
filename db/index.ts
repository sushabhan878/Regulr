/**
 * The application's database handle.
 *
 * A module singleton: serverless platforms reuse a warm instance's modules
 * between invocations, so connections are not re-established per request.
 * See db/driver.ts for how the driver is chosen.
 */
import { createClient, type Client, type Database } from './driver';

declare global {
  // eslint-disable-next-line no-var
  var __dbClient: Client | undefined;
}

const client = global.__dbClient ?? createClient();
if (process.env.NODE_ENV !== 'production') global.__dbClient = client;

export const db = client.db;

/**
 * Release the connection. The app never calls this - a serverless instance
 * keeps its pool warm on purpose - but a one-shot script must, or a
 * node-postgres pool holds the process open after the work is done.
 */
export const closeDb = () => client.close();
export const dbDriver = client.driver;
export type { Database };
export { schema } from './driver';
