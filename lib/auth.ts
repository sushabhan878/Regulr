/** Admin authentication: the session guard every admin route and page uses. */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextResponse } from 'next/server';
import type { Restaurant } from '@/db/schema';
import { fail, unauthorized } from './api';
import { requireRestaurantById, RestaurantGone } from './data/restaurant';
import { checkSession } from './data/session-check';
import { hostServesSurface, requireSurface } from './data/tenant';
import { ADMIN_COOKIE, verifyAdminToken, type AdminSession } from './session';

/** Returns the admin session or null. Use in server components. */
export async function getAdminSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  return verifyAdminToken(jar.get(ADMIN_COOKIE)?.value);
}

/*
 * There were once a `requireAdmin` and a `requireAdminContext` here as well.
 * Nothing called either of them, and that was worth removing rather than
 * leaving: both stopped at "the cookie's signature checks out", so neither
 * noticed an account that had been switched off, removed from the team, or had
 * its password changed since the cookie was issued, and neither checked that
 * the hostname serves the dashboard at all. They read like the obvious guard
 * to reach for, which is what made keeping them a hazard. Use `adminContext`
 * in a route handler and `adminPageContext` in a server component; both are
 * below, and both do those checks.
 */

/** Write access. `staff` may work the order board but not change the menu. */
export const canEdit = (session: AdminSession) =>
  session.role === 'owner' || session.role === 'manager';

/**
 * A session minted before the password changed is refused: that is what makes
 * changing a password end the sessions on other devices.
 */
function stale(session: AdminSession, changedAtMs?: number): boolean {
  if (!changedAtMs || !session.iat) return false;
  // `iat` is whole seconds, so allow a second of slack rather than refusing
  // the session that was created in the same second as the change.
  return session.iat * 1000 < changedAtMs - 1000;
}

const REVOKED = {
  no_account: 'That account no longer exists. Please sign in again.',
  deactivated: 'That account has been switched off. Ask an owner.',
  no_longer_a_member: 'You no longer have access to this restaurant.',
  password_changed: 'Your password changed. Please sign in again.',
} as const;

function revokedReason(
  state: Awaited<ReturnType<typeof checkSession>>,
  session: AdminSession,
): keyof typeof REVOKED {
  if (!state.valid) return state.reason;
  return stale(session, state.passwordChangedAtMs) ? 'password_changed' : 'no_account';
}

/**
 * The guard every admin route handler opens with:
 *
 *   const ctx = await adminContext();
 *   if (!ctx.ok) return ctx.response;
 *   const { session, restaurant } = ctx;
 *
 * It replaces a try/catch around `requireAdmin()` repeated in a dozen files,
 * and it is what makes the tenant impossible to forget: a handler cannot reach
 * `restaurant` without having been handed a verified session that names it.
 */
export type AdminContext =
  | { ok: true; session: AdminSession; restaurant: Restaurant }
  | { ok: false; response: NextResponse };

export async function adminContext(options?: {
  /** Reject `staff`, who may work orders but not change settings or the menu. */
  write?: boolean;
}): Promise<AdminContext> {
  // Is this hostname even an admin address? For the platform's own hostnames
  // middleware has already said yes; this is the same check for a custom
  // domain, which middleware cannot resolve at the edge.
  if (!(await hostServesSurface('admin'))) {
    return {
      ok: false,
      response: fail(404, 'not_found', 'There is no dashboard at this address.'),
    };
  }

  const session = await getAdminSession();
  if (!session) return { ok: false, response: unauthorized() };

  // The cookie is signed, but being signed only proves it was issued - not
  // that the account still exists, is still on this team, or has not changed
  // its password since. That is checked here, on a short cache.
  const state = await checkSession(session.sub, session.restaurantId);
  if (!state.valid || stale(session, state.passwordChangedAtMs)) {
    return { ok: false, response: unauthorized(REVOKED[revokedReason(state, session)]) };
  }

  // The role and the platform flag come from the database, not the cookie, so
  // a demotion applies to a session that is already open rather than when its
  // eight hours are up.
  const live: AdminSession = {
    ...session,
    role: state.role,
    platform: state.isPlatformAdmin || undefined,
  };

  if (options?.write && !canEdit(live)) {
    return {
      ok: false,
      response: fail(
        403,
        'forbidden',
        'Your account can view this but not change it. Ask an owner.',
      ),
    };
  }

  try {
    const restaurant = await requireRestaurantById(session.restaurantId);
    return { ok: true, session: live, restaurant };
  } catch (e) {
    if (e instanceof RestaurantGone) {
      return {
        ok: false,
        response: unauthorized('That restaurant is no longer available.'),
      };
    }
    throw e;
  }
}

/**
 * The same pairing for a server component. A page cannot return a response, so
 * a missing or stale session sends the owner to the sign-in form instead.
 */
export async function adminPageContext(): Promise<{
  session: AdminSession;
  restaurant: Restaurant;
}> {
  await requireSurface('admin');

  const session = await getAdminSession();
  if (!session) redirect('/admin/login');

  const state = await checkSession(session.sub, session.restaurantId);
  if (!state.valid || stale(session, state.passwordChangedAtMs)) {
    redirect('/admin/login');
  }

  try {
    return {
      session: {
        ...session,
        role: state.role,
        platform: state.isPlatformAdmin || undefined,
      },
      restaurant: await requireRestaurantById(session.restaurantId),
    };
  } catch (e) {
    if (e instanceof RestaurantGone) redirect('/admin/login');
    throw e;
  }
}
