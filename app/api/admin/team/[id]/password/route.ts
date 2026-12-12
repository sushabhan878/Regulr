import { badRequest, handler, notFound, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { setPassword, teamFor } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';
import { passwordProblem } from '@/lib/password';
import { resetPasswordSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * An owner sets a new password for someone on the team.
 *
 * There is no self-service reset: no public sign-up, and an email the app
 * cannot send is a worse answer than asking the person who hired them. Without
 * this a forgotten staff password would mean deleting the account and making
 * it again, losing who they are.
 */
export const POST = handler(
  async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can reset someone else\u2019s password.');
    }

    const { data, response } = await parseBody(req, resetPasswordSchema);
    if (response) return response;

    const problem = passwordProblem(data.password);
    if (problem) return badRequest(problem, { password: problem });

    const { id } = await params;

    // Looked up within this restaurant's team, so a membership id belonging to
    // another tenant cannot be used to take over an account there.
    const target = (await teamFor(ctx.restaurant.id)).find(
      (m) => m.membershipId === id,
    );
    if (!target) return notFound('That person is not on this team.');

    if (target.userId === ctx.session.sub) {
      return badRequest(
        'Use Change password for your own account, so the current one is checked.',
      );
    }

    await setPassword(target.userId, data.password);
    // They are signed out everywhere, which is the point of a reset.
    invalidateSessions();

    return ok({
      status: 'reset',
      message: `New password set for ${target.name || target.email}. Share it with them and ask them to change it.`,
    });
  },
);
