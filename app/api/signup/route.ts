import {sendSetupLink,emailFailed,recordSignup} from '@/lib/platform/signup-record';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { signups } from '@/db/schema';
import { fail, handler, ok, parseBody, tooMany } from '@/lib/api';
import { findUserByEmail, membershipsFor, normalizeEmail } from '@/lib/data/accounts';
import { siteUrls } from '@/lib/data/urls';
import { emailConfigured, sendEmail } from '@/lib/email';
import { landingAllowedHere } from '@/lib/platform/landing';
import { NO_PASSWORD } from '@/lib/platform/password-links';
import {z} from 'zod';
import {liveCheckout} from '@/lib/billing/kotak';
import {reserveAutomatic} from '@/lib/billing/automatic';
import {checkout} from '@/lib/billing/checkout';
import { existingAccountEmail } from '@/lib/platform/signup-emails';
import { assignSlug } from '@/lib/platform/slug';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { signupSchema, type SignupInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Signups a day, whoever sends them: each one sends an email. */
const DAILY_SIGNUPS = 80;

export const POST = handler(async (req: Request) => {
  if (!(await landingAllowedHere())) return fail(404, 'not_found', 'Not found.');
  if (!emailConfigured()) return emailFailed();

  const limit = await rateLimit(`signup:ip:${clientIp(req)}`, 5, 60 * 60);
  if (!limit.ok) return tooMany('Too many signups from here. Try again in an hour.', limit.retryAfterSeconds);

  const { data, response } = await parseBody(req, signupSchema.extend({plan:z.enum(["monthly","lifetime"]),token:z.string().uuid()}));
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

  const existing=await findUserByEmail(email);
  if(existing) return existingAccount(data,existing);
  const direct=liveCheckout();
  if(!direct) return fail(503,'unavailable','Payments are unavailable.');
  const {plan,token,...details}=data;
  const result=await reserveAutomatic({details:{...details,email},token},plan);
  if(!result.invoice) return fail(409,'unavailable',result.error);
  return checkout(result.invoice,direct);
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
