import { badRequest, handler, notFound, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { removeDomain } from '@/lib/data/domains';

export const dynamic = 'force-dynamic';

export const DELETE = handler(
  async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can disconnect a domain.');
    }

    const { id } = await params;
    // Scoped to this restaurant, so a guessed id from another tenant finds
    // nothing rather than disconnecting their domain.
    const removed = await removeDomain(ctx.restaurant.id, id);
    if (!removed) return notFound('That domain is not connected here.');

    return ok({ status: 'removed' });
  },
);
