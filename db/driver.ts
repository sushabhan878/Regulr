/**
 * Database driver selection.
 *
 * Production targets Neon, whose serverless driver speaks Postgres over a
 * WebSocket so it works from a serverless function with no long-lived socket.
 * Any other connection string (a Postgres in Docker, a Supabase box, a managed
 * instance) uses node-postgres instead, so the project can be developed and
 * tested without an internet connection.
 *
 * Both drivers support real interactive transactions, which order placement
 * needs, and both expose the same Drizzle query API.
 */
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool as NeonPool } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

export const isNeonUrl = (url: string) =>
  /\.neon\.(tech|build)|neon\.local/i.test(url);

export type Client = {
  db: Database;
  driver: 'neon' | 'postgres';
  close: () => Promise<void>;
};

export function createClient(connectionString?: string): Client {
  const url = connectionString ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and add your Neon connection string.',
    );
  }

  if (isNeonUrl(url)) {
    const pool = new NeonPool({ connectionString: url });
    return {
      // One cast: the two drivers differ in nominal type only, and every call
      // site here uses the API both of them implement.
      db: drizzleNeon(pool, { schema }) as unknown as Database,
      driver: 'neon',
      close: () => pool.end(),
    };
  }

  const pool = new PgPool({
    connectionString: url,
    ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
  });
  return {
    db: drizzlePg(pool, { schema }),
    driver: 'postgres',
    close: () => pool.end(),
  };
}

export { schema };
