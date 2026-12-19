import {db} from '@/db';
import {signups} from '@/db/schema';
import {fail,ok} from '@/lib/api';
import {platformAdminUrl} from '@/lib/data/urls';
import {sendEmail} from '@/lib/email';
import {issuePasswordLink,passwordLinkPath} from './password-links';
import {welcomeEmail} from './signup-emails';
import type {SignupInput} from '@/lib/validation';
export async function sendSetupLink(input: { userId: string; email: string; slug: string; ownerName: string; restaurantName: string }) {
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

export function emailFailed() {
  return fail(503, 'email_failed', 'We could not send the setup email. Submit this form again in a few minutes.');
}

/** Kept for the console's Signup requests list. */
export async function recordSignup(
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

