import { sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { db } from '@/db';
import { handler, ok } from '@/lib/api';
import { env } from '@/lib/env';
import { getRestaurant } from '@/lib/data/restaurant';
import { emailConfigured } from '@/lib/email';
import { HOST_ROLE_HEADER } from '@/lib/tenant-headers';

export const dynamic = 'force-dynamic';

/**
 * Readiness for the platform or for the restaurant on this hostname.
 * Returns 503 when something is actually broken, so uptime checks work.
 */
export const GET = handler(async () => {
  const checks: Record<string, boolean> = {};

  try {
    env();
    checks.configuration = true;
  } catch {
    checks.configuration = false;
  }

  try {
    await db.execute(sql`select checkout_key from orders limit 0`);
    checks.database = true;
  } catch {
    checks.database = false;
  }

  const role = (await headers()).get(HOST_ROLE_HEADER);
  if (checks.database && role !== 'platform' && role !== 'portal') {
    checks.restaurant = Boolean(await getRestaurant().catch(() => null));
  }

  checks.email = emailConfigured();

  const healthy = Object.values(checks).every(Boolean);
  return ok(
    { status: healthy ? 'ok' : 'degraded', checks },
    { status: healthy ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
});
