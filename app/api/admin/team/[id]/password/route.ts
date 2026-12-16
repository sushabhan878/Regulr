import { badRequest, handler, notFound, ok, serverError, tooMany } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { findUserById, teamFor } from '@/lib/data/accounts';
import { platformAdminUrl } from '@/lib/data/urls';
import { sendEmail } from '@/lib/email';
import { issuePasswordLink, passwordLinkPath } from '@/lib/platform/password-links';
import { passwordResetEmail } from '@/lib/platform/signup-emails';
import { rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** Owners can send a reset link to a teammate's own inbox. */
export const POST = handler(
  async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can reset someone else\u2019s password.');
    }

    const { id } = await params;

    const target = (await teamFor(ctx.restaurant.id)).find(
      (m) => m.membershipId === id,
    );
    if (!target) return notFound('That person is not on this team.');

    if (target.userId === ctx.session.sub) {
      return badRequest(
        'Use Change password for your own account, so the current one is checked.',
      );
    }

    const user = await findUserById(target.userId);
    if (!user?.isActive || user.isPlatformAdmin) return notFound('Password reset is unavailable for this account.');
    const limit = await rateLimit(`team:password:${user.id}`, 3, 3600);
    if (!limit.ok) return tooMany('Too many reset requests. Please try again later.', limit.retryAfterSeconds);

    const { token } = await issuePasswordLink({ userId: user.id, createdBy: ctx.session.sub, purpose: 'reset' });
    const url = new URL(passwordLinkPath(token), platformAdminUrl(ctx.restaurant.slug)).toString();
    const sent = await sendEmail(passwordResetEmail(user.email, url));
    if (!sent.ok) return serverError('The reset email could not be sent. Please try again later.');

    return ok({
      status: 'sent',
      message: `Password reset link sent to ${target.email}.`,
    });
  },
);
