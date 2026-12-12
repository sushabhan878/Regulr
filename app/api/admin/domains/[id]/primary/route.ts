import { badRequest, handler, notFound, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { findDomain, setPrimary } from '@/lib/data/domains';

export const dynamic = 'force-dynamic';

/** Choose which verified domain QR codes and links are built from. */
export const POST = handler(
  async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can change the main address.');
    }

    const { id } = await params;
    const row = await findDomain(ctx.restaurant.id, id);
    if (!row) return notFound('That domain is not connected here.');
    if (!row.verifiedAt) {
      return badRequest('Verify that domain before making it the main address.');
    }

    await setPrimary(ctx.restaurant.id, id, row.surface);
    return ok({ status: 'primary', hostname: row.hostname });
  },
);
