import { cookies } from 'next/headers';
import { badRequest, fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { findUserById, setPassword } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';
import { passwordProblem, verifyPassword } from '@/lib/password';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { ADMIN_COOKIE } from '@/lib/session';
import { changePasswordSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const POST = handler(async (req: Request) => {
  const ctx = await adminContext({ ownerOnly: true });
  if (!ctx.ok) return ctx.response;

  const { data, response } = await parseBody(req, changePasswordSchema);
  if (response) return response;

  // Rate limited as hard as the login form: the current password is being
  // guessed here just the same, only from inside a session.
  const limit = await rateLimit(`admin:password:${clientIp(req)}`, 5, 15 * 60);
  if (!limit.ok) {
    const mins = Math.ceil(limit.retryAfterSeconds / 60);
    return tooMany(
      `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
      limit.retryAfterSeconds,
    );
  }

  const user = await findUserById(ctx.session.sub);
  if (!user) return fail(401, 'unauthorized', 'Please sign in again.');

  if (!(await verifyPassword(data.currentPassword, user.passwordHash))) {
    return badRequest('That is not your current password.', {
      currentPassword: 'That is not your current password.',
    });
  }

  const problem = passwordProblem(data.newPassword);
  if (problem) return badRequest(problem, { newPassword: problem });

  await setPassword(user.id, data.newPassword);
  // Ends every other session for this account at once, not in 20 seconds.
  invalidateSessions();

  // Drop the cookie. The session was issued before the password changed, and
  // signing in again is the proof that the new one took.
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);

  return ok({ status: 'changed' });
});
