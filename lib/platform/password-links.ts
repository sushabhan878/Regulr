/**
 * One-time "set your password" links.
 *
 * Used instead of emailing a password. A password sitting in an inbox can be
 * read by anyone who later gets into that inbox; a spent link is worth
 * nothing. The owner is the only person who ever knows their password.
 */
import { createHash } from 'node:crypto';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import { passwordTokens, users } from '@/db/schema';
import { randomToken } from '@/lib/admin/tokens';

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
    await tx
      .delete(passwordTokens)
      .where(and(eq(passwordTokens.userId, input.userId), isNull(passwordTokens.usedAt)));
    await tx.insert(passwordTokens).values({
      userId: input.userId,
      tokenHash: digest(token),
      purpose: input.purpose ?? 'setup',
      expiresAt,
      createdBy: input.createdBy ?? null,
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
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Spend a link. One statement checks and stamps it, so two clicks racing each
 * other cannot both get a user id back.
 */
export async function consumePasswordLink(
  token: string,
): Promise<{ userId: string; email: string } | null> {
  if (!token || token.length > 200) return null;
  const spent = await db
    .update(passwordTokens)
    .set({ usedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(passwordTokens.tokenHash, digest(token)),
        isNull(passwordTokens.usedAt),
        gt(passwordTokens.expiresAt, sql`now()`),
      ),
    )
    .returning({ userId: passwordTokens.userId });
  if (spent.length === 0) return null;

  const user = await db.query.users.findFirst({ where: eq(users.id, spent[0].userId) });
  return user ? { userId: user.id, email: user.email } : null;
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
