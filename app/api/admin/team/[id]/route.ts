import { badRequest, handler, notFound, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { ownerCount, removeTeamMember, teamFor } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';

export const dynamic = 'force-dynamic';

export const DELETE = handler(
  async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can remove people from the team.');
    }

    const { id } = await params;

    const team = await teamFor(ctx.restaurant.id);
    const target = team.find((m) => m.membershipId === id);
    if (!target) return notFound('That person is not on this team.');

    if (target.userId === ctx.session.sub) {
      return badRequest('You cannot remove your own access.');
    }
    // Losing the last owner would leave the restaurant with nobody who can
    // manage it, and no sign-up page to recover through.
    if (target.role === 'owner' && (await ownerCount(ctx.restaurant.id)) <= 1) {
      return badRequest('This is the only owner. Add another owner first.');
    }

    const removed = await removeTeamMember(ctx.restaurant.id, id);
    if (!removed) return notFound('That person is not on this team.');

    // Their dashboard stops working now, not when their token expires.
    invalidateSessions();

    return ok({ status: 'removed' });
  },
);
