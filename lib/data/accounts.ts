/**
 * Owner accounts: who exists, what they may open, and how the first one is
 * created.
 *
 * Replaces the single ADMIN_EMAIL / ADMIN_PASSWORD pair this project started
 * with. That pair was one credential for the whole deployment, which is fine
 * for one restaurant and unsafe the moment there are two: every owner would
 * share a password and any of them could sign into any other's dashboard.
 */
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { members, restaurants, users, type MemberRole } from '@/db/schema';
import { DUMMY_HASH, hashPassword, verifyPassword } from '@/lib/password';

export type Membership = {
  restaurantId: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  role: MemberRole;
};

export type Account = {
  id: string;
  email: string;
  name: string | null;
  isPlatformAdmin: boolean;
};

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/* ------------------------------ lookups --------------------------------- */

export async function findUserByEmail(email: string) {
  return db.query.users.findFirst({ where: eq(users.email, normalizeEmail(email)) });
}

export async function findUserById(id: string) {
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

/**
 * The restaurants this person may open.
 *
 * A platform admin is not given a membership row per tenant - that would mean
 * writing a row for every restaurant ever created. They see all active ones.
 */
export async function membershipsFor(user: {
  id: string;
  isPlatformAdmin: boolean;
}): Promise<Membership[]> {
  if (user.isPlatformAdmin) {
    const rows = await db
      .select({
        restaurantId: restaurants.id,
        slug: restaurants.slug,
        name: restaurants.name,
        logoUrl: restaurants.logoUrl,
      })
      .from(restaurants)
      .where(eq(restaurants.isActive, true))
      .orderBy(asc(restaurants.name));
    return rows.map((r) => ({ ...r, role: 'owner' as const }));
  }

  return db
    .select({
      restaurantId: restaurants.id,
      slug: restaurants.slug,
      name: restaurants.name,
      logoUrl: restaurants.logoUrl,
      role: members.role,
    })
    .from(members)
    .innerJoin(restaurants, eq(restaurants.id, members.restaurantId))
    .where(and(eq(members.userId, user.id), eq(restaurants.isActive, true)))
    .orderBy(asc(restaurants.name));
}

/** One membership, or null. The authorisation check for a chosen tenant. */
export async function membershipFor(
  user: { id: string; isPlatformAdmin: boolean },
  restaurantId: string,
): Promise<Membership | null> {
  const all = await membershipsFor(user);
  return all.find((m) => m.restaurantId === restaurantId) ?? null;
}

/* --------------------------- authentication ------------------------------ */

export type AuthResult =
  | { ok: true; user: Account; memberships: Membership[] }
  | { ok: false };

/**
 * Check an email and password. Always runs a full scrypt verification, even
 * when the email is unknown, so the time taken does not reveal whether an
 * account exists.
 */
export async function authenticate(
  email: string,
  password: string,
): Promise<AuthResult> {
  const row = await findUserByEmail(email);
  const matched = await verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);

  if (!row || !matched || !row.isActive) return { ok: false };

  const memberships = await membershipsFor(row);
  if (memberships.length === 0) return { ok: false };

  return {
    ok: true,
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      isPlatformAdmin: row.isPlatformAdmin,
    },
    memberships,
  };
}

export async function touchLastLogin(userId: string): Promise<void> {
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));
}

/* ------------------------------ mutations -------------------------------- */

export async function createUser(input: {
  email: string;
  password: string;
  name?: string | null;
  isPlatformAdmin?: boolean;
}): Promise<Account> {
  const [row] = await db
    .insert(users)
    .values({
      email: normalizeEmail(input.email),
      passwordHash: await hashPassword(input.password),
      name: input.name?.trim() || null,
      isPlatformAdmin: input.isPlatformAdmin ?? false,
    })
    .returning();
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    isPlatformAdmin: row.isPlatformAdmin,
  };
}

export async function grantMembership(
  userId: string,
  restaurantId: string,
  role: MemberRole = 'owner',
): Promise<void> {
  await db
    .insert(members)
    .values({ userId, restaurantId, role })
    .onConflictDoNothing({
      target: [members.userId, members.restaurantId],
    });
}

/**
 * Replace a password. Stamps `passwordChangedAt`, which is what refuses the
 * sessions that were signed before the change - the other devices.
 *
 * Callers in a request context should follow this with `invalidateSessions()`
 * so the refusal is immediate rather than within the check's cache window.
 */
export async function setPassword(
  userId: string,
  password: string,
): Promise<void> {
  const passwordHash = await hashPassword(password);
  const now = new Date();
  await db
    .update(users)
    .set({
      passwordHash,
      passwordChangedAt: now,
      updatedAt: now,
    })
    .where(eq(users.id, userId));
}

export async function setName(userId: string, name: string): Promise<void> {
  await db
    .update(users)
    .set({ name: name.trim() || null, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

/* ------------------------------ bootstrap -------------------------------- */

export async function userCount(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users);
  return row?.n ?? 0;
}

/**
 * Create the first account from ADMIN_EMAIL / ADMIN_PASSWORD, and give it every
 * restaurant that already exists.
 *
 * Runs only while the users table is empty, so it cannot overwrite a real
 * account or quietly re-grant access after someone has been removed. This is
 * the one and only path from the old env-credential world to owner accounts;
 * once a user exists it does nothing for ever after.
 */
export async function ensureBootstrapOwner(): Promise<
  | { created: true; email: string; restaurants: number }
  | { created: false; reason: 'already_has_users' | 'no_env_credentials' }
> {
  if ((await userCount()) > 0) return { created: false, reason: 'already_has_users' };

  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return { created: false, reason: 'no_env_credentials' };

  const account = await createUser({
    email,
    password,
    name: 'Owner',
    // Whoever holds the deployment's env file is the operator.
    isPlatformAdmin: true,
  });

  const all = await db.select({ id: restaurants.id }).from(restaurants);
  for (const r of all) await grantMembership(account.id, r.id, 'owner');

  return { created: true, email: account.email, restaurants: all.length };
}

/* -------------------------------- the team ------------------------------- */

export type TeamMember = {
  membershipId: string;
  userId: string;
  email: string;
  name: string | null;
  role: MemberRole;
  lastLoginAt: Date | null;
};

export async function teamFor(restaurantId: string): Promise<TeamMember[]> {
  return db
    .select({
      membershipId: members.id,
      userId: users.id,
      email: users.email,
      name: users.name,
      role: members.role,
      lastLoginAt: users.lastLoginAt,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.restaurantId, restaurantId))
    .orderBy(asc(members.createdAt));
}

/**
 * Add someone to one restaurant. An email that already has an account is
 * granted access to this restaurant rather than duplicated - the same person
 * working at two outlets keeps one password.
 */
export async function addTeamMember(input: {
  restaurantId: string;
  email: string;
  name?: string;
  role: MemberRole;
  password: string;
}): Promise<{ created: boolean; userId: string }> {
  const existing = await findUserByEmail(input.email);

  if (existing) {
    // Their password is their own; it is not reset by being invited again.
    await grantMembership(existing.id, input.restaurantId, input.role);
    return { created: false, userId: existing.id };
  }

  const account = await createUser({
    email: input.email,
    password: input.password,
    name: input.name ?? null,
  });
  await grantMembership(account.id, input.restaurantId, input.role);
  return { created: true, userId: account.id };
}

/**
 * Remove a membership. Takes the restaurant id as well as the membership id so
 * a guessed id from another tenant cannot be deleted through this path.
 */
export async function removeTeamMember(
  restaurantId: string,
  membershipId: string,
): Promise<boolean> {
  const rows = await db
    .delete(members)
    .where(and(eq(members.id, membershipId), eq(members.restaurantId, restaurantId)))
    .returning({ id: members.id });
  return rows.length > 0;
}

export async function ownerCount(restaurantId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(members)
    .where(and(eq(members.restaurantId, restaurantId), eq(members.role, 'owner')));
  return row?.n ?? 0;
}
