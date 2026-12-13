import { db } from '@/db';
import { signups } from '@/db/schema';
import { fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { findUserByEmail, membershipsFor, normalizeEmail } from '@/lib/data/accounts';
import { platformAdminUrl, siteUrls } from '@/lib/data/urls';
import { sendEmail } from '@/lib/email';
import { hashPassword } from '@/lib/password';
import { audit } from '@/lib/platform/audit';
import { landingAllowedHere } from '@/lib/platform/landing';
import { generateOwnerPassword } from '@/lib/platform/owner-password';
import { provisionRestaurant } from '@/lib/platform/provision';
import { existingAccountEmail, welcomeEmail } from '@/lib/platform/signup-emails';
import { assignSlug } from '@/lib/platform/slug';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { signupSchema, type SignupInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Signups a day, whoever sends them: each one sends an email. */
const DAILY_SIGNUPS = 80;

class EmailNotSent extends Error {}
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
 * Self-signup: create the restaurant straight away and email the owner their
 * login details - their email and a generated password - with their own
 * dashboard address, admin-<slug>.<platform>.
 *
 * The welcome email is sent inside the setup transaction. If it cannot be
 * sent, nothing is kept and the form says so, so there is never a restaurant
 * whose owner has no way in.
 */
export const POST = handler(async (req: Request) => {
  if (!(await landingAllowedHere())) return fail(404, 'not_found', 'Not found.');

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
  if (await findUserByEmail(email)) return existingAccount(data, email);

  const password = generateOwnerPassword();
  const passwordHash = await hashPassword(password);

  // Two tries: the address picked can be taken by a signup racing this one.
  for (let attempt = 0; attempt < 2; attempt++) {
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
        ownerPasswordHash: passwordHash,
        beforeCommit: async ({ ownerIsNew }) => {
          // An account appeared since the check above: never email a
          // password that is not theirs.
          if (!ownerIsNew) throw new AccountExists();
          const sent = await sendEmail(
            welcomeEmail({
              to: email,
              ownerName: data.ownerName,
              restaurantName: data.restaurantName,
              dashboardUrl: platformAdminUrl(slug),
              password,
            }),
          );
          if (!sent.ok) throw new EmailNotSent();
        },
      });
      if (!result.ok) continue;

      await recordSignup(data, email, slug, 'converted', result.restaurant.id);
      await audit({
        actor: null,
        action: 'restaurant.create',
        restaurantId: result.restaurant.id,
        detail: { slug, source: 'signup' },
      });
      return ok({ status: 'created' });
    } catch (err) {
      if (isA(err, AccountExists)) return existingAccount(data, email);
      if (isA(err, EmailNotSent)) {
        return fail(
          503,
          'email_failed',
          'We could not email your login details just now, so nothing was set up. Please try again in a few minutes.',
        );
      }
      throw err;
    }
  }
  return fail(409, 'conflict', 'Something clashed while setting up. Please try again.');
});

/**
 * The email already has an account. Tell its owner where to sign in instead
 * of creating anything; the browser gets the same answer as a new signup.
 */
async function existingAccount(data: SignupInput, email: string) {
  const user = await findUserByEmail(email);
  const dashboards = user
    ? await Promise.all(
        (await membershipsFor({ id: user.id, isPlatformAdmin: false })).map(async (m) => ({
          name: m.name,
          url: (await siteUrls({ restaurantId: m.restaurantId, slug: m.slug })).admin,
        })),
      )
    : [];
  const sent = await sendEmail(existingAccountEmail({ to: email, ownerName: user?.name || data.ownerName, dashboards }));
  if (!sent.ok) console.error('[signup] could not send the existing-account email');

  await recordSignup(data, email, await assignSlug(data.restaurantName, data.city), 'new', null);
  return ok({ status: 'created' });
}

/** Kept for the console's Signup requests list. */
async function recordSignup(
  data: SignupInput,
  email: string,
  slug: string,
  status: 'new' | 'converted',
  restaurantId: string | null,
) {
  await db.insert(signups).values({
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
