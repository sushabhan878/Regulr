import { badRequest, fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { setPassword } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';
import { hostServesSurface } from '@/lib/data/tenant';
import { passwordProblem } from '@/lib/password';
import { consumePasswordLink } from '@/lib/platform/password-links';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { setPasswordSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * Use a one-time link to choose a password. Public: the person has no
 * password yet, which is the point. The token is the authority.
 */
export const POST = handler(async (req: Request) => {
  if (!(await hostServesSurface('admin'))) {
    return fail(404, 'not_found', 'There is no dashboard at this address.');
  }

  const limit = await rateLimit(`admin:set-password:ip:${clientIp(req)}`, 10, 15 * 60);
  if (!limit.ok) {
    return tooMany('Too many attempts. Try again in a few minutes.', limit.retryAfterSeconds);
  }

  const { data, response } = await parseBody(req, setPasswordSchema);
  if (response) return response;

  // Checked before the link is spent, so a weak first try does not burn it.
  const problem = passwordProblem(data.password);
  if (problem) return badRequest(problem, { password: problem });

  const spent = await consumePasswordLink(data.token);
  if (!spent) {
    return fail(410, 'link_expired', 'This link has expired or was already used. Ask for a new one.');
  }

  await setPassword(spent.userId, data.password);
  // Like any password change, this signs out every other device.
  invalidateSessions();

  return ok({ status: 'set', email: spent.email });
});
