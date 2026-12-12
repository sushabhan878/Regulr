/**
 * Is this admin session still good?
 *
 * The session is a signed cookie with no server-side record, which is what
 * makes it cheap - but it also means nothing happens when an owner removes
 * someone from the team or changes a password. The token keeps working until
 * it expires, up to eight hours later.
 *
 * So each admin request re-checks the account behind the session, and the
 * answer is cached for a few seconds. The cost is roughly one small query per
 * session per cache window rather than one per request; the removal takes
 * effect within that window, and immediately when the code that changed
 * something invalidates the tag.
 */
import { unstable_cache, revalidateTag } from 'next/cache';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { TAGS } from '@/lib/cache';
import type { MemberRole } from '@/db/schema';

export type SessionState =
  | {
      valid: true;
      role: MemberRole;
      /** Re-read from the database, so revoking it applies to open sessions. */
      isPlatformAdmin: boolean;
      /**
       * Epoch milliseconds, not a Date.
       *
       * `unstable_cache` stores its result as JSON, so a Date would come back
       * from a cache hit as a string and `.getTime()` would throw on every
       * request but the first. A number survives the round trip unchanged.
       */
      passwordChangedAtMs: number;
    }
  | { valid: false; reason: 'no_account' | 'deactivated' | 'no_longer_a_member' };

type Row = {
  is_active: boolean;
  is_platform_admin: boolean;
  password_changed_at: string;
  role: MemberRole | null;
};

const SECONDS = 20;

const load = unstable_cache(
  async (userId: string, restaurantId: string): Promise<SessionState> => {
    // One statement: the account, and its membership of this one restaurant.
    // A platform admin has no membership row and does not need one.
    const res = await db.execute(sql`
      SELECT u.is_active,
             u.is_platform_admin,
             u.password_changed_at,
             m.role
      FROM users u
      LEFT JOIN memberships m
        ON m.user_id = u.id AND m.restaurant_id = ${restaurantId}
      WHERE u.id = ${userId}
      LIMIT 1
    `);

    const row = ((res as unknown as { rows?: Row[] }).rows ?? [])[0];
    if (!row) return { valid: false, reason: 'no_account' };
    if (!row.is_active) return { valid: false, reason: 'deactivated' };
    if (!row.role && !row.is_platform_admin) {
      return { valid: false, reason: 'no_longer_a_member' };
    }

    return {
      valid: true,
      role: row.role ?? 'owner',
      isPlatformAdmin: row.is_platform_admin,
      passwordChangedAtMs: new Date(row.password_changed_at).getTime(),
    };
  },
  ['admin-session-check'],
  { tags: [TAGS.accounts], revalidate: SECONDS },
);

export const checkSession = (userId: string, restaurantId: string) =>
  load(userId, restaurantId);

/** Call after anything that should end other sessions straight away. */
export const invalidateSessions = () => revalidateTag(TAGS.accounts);
