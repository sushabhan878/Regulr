/**
 * The console's own sign-in.
 *
 * Accounts are the restaurant app's `users` rows with `is_platform_admin` set:
 * the same email and password, but a separate cookie signed with this app's
 * own SESSION_SECRET, on this app's own domain. A restaurant dashboard session
 * is worth nothing here, and the other way round.
 *
 * Every request re-reads the account, so switching the flag off, deactivating
 * the account or changing its password ends a console session at once.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { one } from './db';
import { COOKIE, readToken, type Operator } from './token';

export { COOKIE, cookieOptions, signSession, type Operator } from './token';

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  is_active: boolean;
  is_platform_admin: boolean;
  password_changed_at: string | Date;
};

/** The signed-in operator, re-checked against the database, or null. */
export async function currentOperator(): Promise<Operator | null> {
  const claims = await readToken((await cookies()).get(COOKIE)?.value);
  if (!claims) return null;

  const row = await one<UserRow>(
    'SELECT id, email, name, is_active, is_platform_admin, password_changed_at FROM users WHERE id = $1',
    [claims.sub],
  );
  if (!row || !row.is_active || !row.is_platform_admin) return null;
  // A session from before the last password change is over.
  if (claims.iat * 1000 < new Date(row.password_changed_at).getTime() - 1000) return null;

  return { id: row.id, email: row.email, name: row.name };
}

/** For pages: the operator, or off to sign in. */
export async function requireOperator(): Promise<Operator> {
  const op = await currentOperator();
  if (!op) redirect('/login');
  return op;
}
