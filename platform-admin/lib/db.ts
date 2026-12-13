/**
 * The shared database: the same Neon project the restaurant app uses.
 *
 * Plain SQL rather than a copy of the restaurant app's Drizzle schema, so
 * there is no second schema here to drift. The restaurant app owns the tables
 * and their migrations; this console reads them, and sends any write the guest
 * side must notice through that app's internal API (lib/main-api.ts).
 *
 * On Vercel it talks to Neon over HTTP: no connection to keep warm between
 * invocations. Any other URL (a local Docker Postgres) goes through `pg`.
 */
import { neon } from '@neondatabase/serverless';
import { Pool } from 'pg';

const url = () => {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error('DATABASE_URL is not set. See .env.example.');
  return value;
};

const isNeon = (u: string) => /\.neon\.(tech|build)/i.test(u);

let pool: Pool | undefined;

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const u = url();
  if (isNeon(u)) {
    const sql = neon(u);
    return (await sql.query(text, params)) as T[];
  }
  pool ??= new Pool({ connectionString: u, max: 3 });
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

/** Postgres timestamps arrive as Date from `pg` and as strings over HTTP. */
export const iso = (v: unknown): string | null => (v ? new Date(v as string).toISOString() : null);
