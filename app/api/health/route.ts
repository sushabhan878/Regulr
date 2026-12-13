import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { handler, ok } from '@/lib/api';
import { env } from '@/lib/env';
import { getRestaurant } from '@/lib/data/restaurant';
import { cloudinaryConfigured } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

/**
 * Deployment smoke test: is the environment valid, is the database reachable,
 * has it been seeded, and which optional services are wired up.
 * Returns 503 when something is actually broken, so uptime checks work.
 */
export const GET = handler(async () => {
  const checks: Record<string, { ok: boolean; detail?: string }> = {};

  try {
    env();
    checks.env = { ok: true };
  } catch (err) {
    checks.env = {
      ok: false,
      detail: err instanceof Error ? err.message : 'invalid',
    };
  }

  try {
    await db.execute(sql`select 1`);
    checks.database = { ok: true };
  } catch {
    checks.database = { ok: false, detail: 'cannot connect' };
  }

  if (checks.database.ok) {
    const restaurant = await getRestaurant().catch(() => null);
    checks.seeded = restaurant
      ? { ok: true, detail: restaurant.slug }
      : { ok: false, detail: 'run `npm run db:seed`' };
  }

  checks.email = {
    ok: !!process.env.RESEND_API_KEY || process.env.NODE_ENV !== 'production',
    detail: process.env.RESEND_API_KEY ? 'resend' : 'not configured - emails print to the log in development',
  };
  checks.images = {
    ok: true,
    detail: cloudinaryConfigured()
      ? 'cloudinary'
      : 'not configured - photo upload is disabled',
  };

  const healthy = Object.values(checks).every((c) => c.ok);
  return ok(
    { status: healthy ? 'ok' : 'degraded', checks },
    { status: healthy ? 200 : 503 },
  );
});
