import { cookies } from 'next/headers';
import { z } from 'zod';
import { clientIp, fail } from '@/lib/api';
import { one, query } from '@/lib/db';
import { rateLimit } from '@/lib/data';
import { DUMMY_HASH, verifyPassword } from '@/lib/password';
import { COOKIE, cookieOptions, signSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

type Row = { id: string; email: string; name: string | null; password_hash: string; is_active: boolean; is_platform_admin: boolean };

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return fail(400, 'Enter your email and password.');
  const { email, password } = parsed.data;

  // Per network and per account, like the restaurant app's own sign-in.
  const limits = [
    await rateLimit(`console:login:ip:${clientIp(req)}`, 5, 15 * 60),
    await rateLimit(`console:login:email:${email}`, 10, 60 * 60),
  ];
  const blocked = limits.find((l) => !l.ok);
  if (blocked) {
    const mins = Math.ceil(blocked.retryAfterSeconds / 60);
    return fail(429, `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
  }

  const row = await one<Row>(
    'SELECT id, email, name, password_hash, is_active, is_platform_admin FROM users WHERE email = $1',
    [email],
  );
  // Always a full scrypt check, so the time taken says nothing about the account.
  const matched = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
  // One answer for every failure, platform flag included: a restaurant owner
  // learns nothing about the console by trying their password here.
  if (!row || !matched || !row.is_active || !row.is_platform_admin) {
    return fail(401, 'Those details do not match.');
  }

  (await cookies()).set(COOKIE, await signSession({ id: row.id, email: row.email, name: row.name }), cookieOptions);
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [row.id]);
  return Response.json({ status: 'signed_in' });
}
