/**
 * One-time "set your password" links.
 *
 * Used instead of emailing a password. A password sitting in an inbox can be
 * read by anyone who later gets into that inbox; a spent link is worth
 * nothing. The owner is the only person who ever knows their password.
 */
import { createHash } from 'node:crypto';
import { and, eq, gt, gte, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { passwordTokens, users } from '@/db/schema';
import { randomToken } from '@/lib/admin/tokens';
import { hashPassword } from '@/lib/password';

export const LINK_TTL_HOURS = 48;

/** A password hash no password can match: verifyPassword() refuses any
 *  digest that is not in the scrypt format. The account exists, but nobody
 *  can sign into it until the link is used. */
export const NO_PASSWORD = 'unset';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Issue a fresh link for one person. Any earlier unused link for them stops
 * working, so only the newest link someone was sent is live.
 */
export async function issuePasswordLink(input: {
  userId: string;
  purpose?: 'setup' | 'reset';
  createdBy?: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + LINK_TTL_HOURS * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).for('update');
    await tx
      .delete(passwordTokens)
      .where(and(eq(passwordTokens.userId, input.userId), isNull(passwordTokens.usedAt)));
    await tx.insert(passwordTokens).values({
      userId: input.userId,
      tokenHash: digest(token),
      purpose: input.purpose ?? 'setup',
      expiresAt,
      createdBy: input.createdBy ?? null,
      createdAt: sql`clock_timestamp()`,
    });
  });

  return { token, expiresAt };
}

/** The path of the page a link opens. The caller adds the origin. */
export const passwordLinkPath = (token: string) =>
  `/admin/set-password?token=${encodeURIComponent(token)}`;

/** Who a link is for, without spending it. For the page that shows the form. */
export async function peekPasswordLink(
  token: string,
): Promise<{ email: string; name: string | null; purpose: string } | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db
    .select({ email: users.email, name: users.name, purpose: passwordTokens.purpose })
    .from(passwordTokens)
    .innerJoin(users, eq(users.id, passwordTokens.userId))
    .where(
      and(
        eq(passwordTokens.tokenHash, digest(token)),
        isNull(passwordTokens.usedAt),
        gt(passwordTokens.expiresAt, sql`now()`),
        gte(passwordTokens.createdAt, users.passwordChangedAt),
        eq(users.isActive, true),
        or(eq(passwordTokens.purpose, 'reset'), eq(users.passwordHash, NO_PASSWORD)),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Spend a link and change the password in the same transaction. The account
 * lock also serializes this with issuance and other password changes.
 */
export async function resetPasswordFromLink(
  token: string,
  password: string,
): Promise<{ email: string } | null> {
  if (!token || token.length > 200) return null;
  const tokenHash = digest(token);
  const link = await db.query.passwordTokens.findFirst({
    columns: { userId: true },
    where: and(eq(passwordTokens.tokenHash, tokenHash), isNull(passwordTokens.usedAt), gt(passwordTokens.expiresAt, sql`now()`)),
  });
  if (!link) return null;
  const passwordHash = await hashPassword(password);

  return db.transaction(async (tx) => {
    const [user] = await tx.select({ email: users.email, passwordHash: users.passwordHash, passwordChangedAt: users.passwordChangedAt })
      .from(users).where(and(eq(users.id, link.userId), eq(users.isActive, true))).for('update');
    if (!user) return null;
    const now = new Date();
    const [spent] = await tx.update(passwordTokens).set({ usedAt: now, updatedAt: now }).where(and(
      eq(passwordTokens.tokenHash, tokenHash),
      eq(passwordTokens.userId, link.userId),
      isNull(passwordTokens.usedAt),
      gt(passwordTokens.expiresAt, sql`now()`),
      gte(passwordTokens.createdAt, user.passwordChangedAt),
      user.passwordHash === NO_PASSWORD ? undefined : eq(passwordTokens.purpose, 'reset'),
    )).returning({ id: passwordTokens.id });
    if (!spent) return null;

    await tx.update(users).set({ passwordHash, passwordChangedAt: now, updatedAt: now })
      .where(eq(users.id, link.userId));
    return { email: user.email };
  });
}

/**
 * The full link for one restaurant's owner: on that restaurant's own admin
 * address when there is one, so the owner lands where they will sign in.
 */
export async function ownerLinkUrl(
  restaurant: { id: string; slug: string },
  token: string,
): Promise<string> {
  const { siteUrls } = await import('@/lib/data/urls');
  const { admin } = await siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug });
  return `${new URL(admin).origin}${passwordLinkPath(token)}`;
}
