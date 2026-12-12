import { badRequest, handler, notFound, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { findDomain, markVerified } from '@/lib/data/domains';
import { checkTxt } from '@/lib/dns';
import { verificationRecord } from '@/lib/hostnames';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Look for the TXT record and, if it is there, mark the domain verified.
 *
 * Driven by the owner pressing a button rather than by a background job: DNS
 * propagation takes minutes to hours, and the person who just edited their
 * records is the one who knows when to look again.
 */
export const POST = handler(
  async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await adminContext();
    if (!ctx.ok) return ctx.response;
    if (ctx.session.role !== 'owner') {
      return badRequest('Only an owner can verify a domain.');
    }

    // A DNS lookup per press, so this is capped: 20 an hour is plenty for
    // someone waiting on propagation and not enough to be a traffic source.
    const limit = await rateLimit(`domain:verify:${clientIp(req)}`, 20, 3600);
    if (!limit.ok) {
      const mins = Math.ceil(limit.retryAfterSeconds / 60);
      return badRequest(
        `Checked too many times. Wait ${mins} minute${mins === 1 ? '' : 's'} and try again.`,
      );
    }

    const { id } = await params;
    const row = await findDomain(ctx.restaurant.id, id);
    if (!row) return notFound('That domain is not connected here.');

    if (row.verifiedAt) return ok({ status: 'verified' });

    const record = verificationRecord(row.hostname, row.verificationToken);
    const result = await checkTxt(record.name, record.value);

    if (!result.ok) {
      return ok({
        status: 'pending',
        reason: result.reason,
        message: MESSAGES[result.reason],
        record,
        found: result.found,
      });
    }

    await markVerified(ctx.restaurant.id, id);
    return ok({ status: 'verified', message: `${row.hostname} is connected.` });
  },
);

const MESSAGES = {
  no_record:
    'No TXT record found yet. Add it at your DNS provider, then check again - it can take a few minutes to an hour to appear.',
  wrong_value:
    'A TXT record is there, but the value does not match. Check it was copied in full.',
  lookup_failed:
    'The DNS lookup did not come back. Try again in a moment.',
} as const;
