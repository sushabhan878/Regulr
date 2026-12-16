import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { auditLog, signups } from '@/db/schema';
import { fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { findUserByEmail, membershipsFor, normalizeEmail } from '@/lib/data/accounts';
import { platformAdminUrl, siteUrls } from '@/lib/data/urls';
import { emailConfigured, sendEmail } from '@/lib/email';
import { landingAllowedHere } from '@/lib/platform/landing';
import { issuePasswordLink, NO_PASSWORD, passwordLinkPath } from '@/lib/platform/password-links';
import { provisionRestaurant } from '@/lib/platform/provision';
import { existingAccountEmail, welcomeEmail } from '@/lib/platform/signup-emails';
import { assignSlug } from '@/lib/platform/slug';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { signupSchema, type SignupInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Signups a day, whoever sends them: each one sends an email. */
const DAILY_SIGNUPS = 80;

class AccountExists extends Error {}

/** Thrown inside the setup transaction; may come back wrapped. */
function isA(err: unknown, kind: new () => Error): boolean {
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    if (e instanceof kind) return true;
    if (typeof e !== 'object') break;
  }
  return false;
}

/**
 * Create a restaurant and its signup record together. Deliver the setup link
 * after commit, so retrying an email failure can reuse the pending signup.
 */
export const POST = handler(async (req: Request) => {
  if (!(await landingAllowedHere())) return fail(404, 'not_found', 'Not found.');
  if (!emailConfigured()) return emailFailed();

  const limit = await rateLimit(`signup:ip:${clientIp(req)}`, 5, 60 * 60);
  if (!limit.ok) return tooMany('Too many signups from here. Try again in an hour.', limit.retryAfterSeconds);

  const { data, response } = await parseBody(req, signupSchema);
  if (response) return response;

  // The honeypot: a person never sees this field. Answer as if it worked, so
  // a bot learns nothing.
  if (data.website) return ok({ status: 'received' });

  // A ceiling for everyone together, so a flood of fake signups cannot burn
  // through the email quota or the sending domain's reputation.
  const daily = await rateLimit('signup:global', DAILY_SIGNUPS, 24 * 60 * 60);
  if (!daily.ok) {
    return fail(503, 'busy', 'We have had a lot of signups today. Please try again tomorrow.');
  }

  const email = normalizeEmail(data.email);
  const inbox = await rateLimit(`signup:email:${email}`, 3, 3600);
  if (!inbox.ok) return tooMany('Too many requests for this email. Try again later.', inbox.retryAfterSeconds);

  // Two tries: the address picked can be taken by a signup racing this one.
  for (let attempt = 0; attempt < 2; attempt++) {
    const existing = await findUserByEmail(email);
    if (existing) return existingAccount(data, existing);
    const slug = await assignSlug(data.restaurantName, data.city);
    try {
      const result = await provisionRestaurant({
        name: data.restaurantName,
        slug,
        ownerEmail: email,
        ownerName: data.ownerName,
        phone: data.phone,
        city: data.city,
        // New restaurants start empty: the owner adds their own menu and tables.
        starter: false,
        beforeCommit: async ({ ownerIsNew, restaurant }, tx) => {
          if (!ownerIsNew) throw new AccountExists();
          await recordSignup(data, email, slug, 'converted', restaurant.id, tx);
          await tx.insert(auditLog).values({
            action: 'restaurant.create',
            restaurantId: restaurant.id,
            detail: { slug, source: 'signup' },
          });
        },
      });
      if (!result.ok) continue;

      return sendSetupLink({
        userId: result.ownerId, email, slug,
        ownerName: data.ownerName, restaurantName: result.restaurant.name,
      });
    } catch (err) {
      if (isA(err, AccountExists)) continue;
      throw err;
    }
  }
  return fail(409, 'conflict', 'Something clashed while setting up. Please try again.');
});

/**
 * The email already has an account. Tell its owner where to sign in instead
 * of creating anything; the browser gets the same answer as a new signup.
 */
async function existingAccount(data: SignupInput, user: NonNullable<Awaited<ReturnType<typeof findUserByEmail>>>) {
  const email = user.email;
  const memberships = await membershipsFor({ id: user.id, isPlatformAdmin: false });
  if (user.isActive && !user.isPlatformAdmin && user.passwordHash === NO_PASSWORD) {
    const pending = await db.query.signups.findFirst({
      where: and(eq(signups.email, email), eq(signups.status, 'converted')),
    });
    const restaurant = memberships.find((m) => m.restaurantId === pending?.restaurantId && m.role === 'owner');
    if (restaurant) {
      return sendSetupLink({ userId: user.id, email, slug: restaurant.slug,
        ownerName: user.name || data.ownerName, restaurantName: restaurant.name });
    }
  }

  const dashboards = await Promise.all(memberships.map(async (m) => ({
    name: m.name,
    url: (await siteUrls({ restaurantId: m.restaurantId, slug: m.slug })).admin,
  })));
  const sent = await sendEmail(existingAccountEmail({ to: email, ownerName: user.name || data.ownerName, dashboards }));
  if (!sent.ok) return emailFailed();

  await recordSignup(data, email, await assignSlug(data.restaurantName, data.city), 'new', null);
  return ok({ status: 'created' });
}

async function sendSetupLink(input: { userId: string; email: string; slug: string; ownerName: string; restaurantName: string }) {
  const dashboardUrl = platformAdminUrl(input.slug);
  const { token } = await issuePasswordLink({ userId: input.userId });
  const sent = await sendEmail(welcomeEmail({
    to: input.email,
    ownerName: input.ownerName,
    restaurantName: input.restaurantName,
    dashboardUrl,
    setupUrl: new URL(passwordLinkPath(token), dashboardUrl).toString(),
  }));
  return sent.ok ? ok({ status: 'created' }) : emailFailed();
}

function emailFailed() {
  return fail(503, 'email_failed', 'We could not send the setup email. Submit this form again in a few minutes.');
}

/** Kept for the console's Signup requests list. */
async function recordSignup(
  data: SignupInput,
  email: string,
  slug: string,
  status: 'new' | 'converted',
  restaurantId: string | null,
  executor: Pick<typeof db, 'insert'> = db,
) {
  await executor.insert(signups).values({
    restaurantName: data.restaurantName,
    slug,
    ownerName: data.ownerName,
    email,
    phone: data.phone,
    city: data.city || null,
    message: data.message || null,
    status,
    restaurantId,
  });
}
