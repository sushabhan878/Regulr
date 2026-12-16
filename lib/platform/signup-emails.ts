/**
 * The emails a self-signup sends. Plain text and HTML of the same message:
 * some mail apps show only one, and spam filters like having both.
 */
import { brand } from '@/lib/brand';
import type { Email } from '@/lib/email';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there';

/** A simple, single-column layout that holds up in Gmail and Outlook. */
function layout(title: string, body: string): string {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 20px;font-size:15px;font-weight:700;color:#1d4ed8">${esc(brand.name)}</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(title)}</h1>
${body}
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#6b7280">This email was sent from a no-reply address.</p>
</td></tr>
</table>
</body></html>`;
}

const p = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${html}</p>`;

function button(href: string, label: string): string {
  return `<p style="margin:22px 0"><a href="${esc(href)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:8px">${esc(label)}</a></p>`;
}

export function welcomeEmail(input: {
  to: string;
  ownerName: string;
  restaurantName: string;
  dashboardUrl: string;
  setupUrl: string;
}): Email {
  const name = firstName(input.ownerName);
  const subject = `Welcome to ${brand.name}: your dashboard for ${input.restaurantName} is ready`;

  const text = [
    `Hi ${name},`,
    '',
    `Thank you for signing up with ${brand.name}! Your dashboard for ${input.restaurantName} is ready.`,
    '',
    `Choose your password: ${input.setupUrl}`,
    'This link expires after 48 hours and can be used once.',
    '',
    `Sign in at ${input.dashboardUrl} with ${input.to}.`,
    '',
    'To get started, add your dishes under Menu, then add your tables and print their QR codes under Tables & QR.',
    '',
    `Welcome aboard,`,
    `The ${brand.name} team`,
  ].join('\n');

  const html = layout(
    `Your dashboard for ${input.restaurantName} is ready`,
    p(`Hi ${esc(name)},`) +
      p(
        `Thank you for signing up with ${esc(brand.name)}! Your dashboard for <b>${esc(input.restaurantName)}</b> is ready.`,
      ) +
      button(input.setupUrl, 'Choose your password') +
      p('This link expires after 48 hours and can be used once.') +
      p(
        `Sign in to <a href="${esc(input.dashboardUrl)}">your dashboard</a> with ${esc(input.to)}.`,
      ) +
      p(
        'To get started, add your dishes under <b>Menu</b>, then add your tables and print their QR codes under <b>Tables &amp; QR</b>.',
      ) +
      p(`Welcome aboard,<br>The ${esc(brand.name)} team`),
  );

  return { to: input.to, subject, text, html };
}

export function passwordResetEmail(to: string, url: string): Email {
  const subject = `Reset your ${brand.name} password`;
  const notice = 'This link expires after 48 hours and can be used once. If you did not expect it, you can ignore this email.';
  return {
    to,
    subject,
    text: `${subject}\n\n${url}\n\n${notice}`,
    html: layout(subject, button(url, 'Reset your password') + p(notice)),
  };
}

/**
 * Someone signed up with an email that already has an account. Nothing new
 * is created and the password is left alone: resetting it would let anyone
 * who types your email address lock you out. The form shows the same
 * "check your inbox" either way, so it does not reveal who has an account.
 */
export function existingAccountEmail(input: {
  to: string;
  ownerName: string;
  dashboards: { name: string; url: string }[];
}): Email {
  const name = firstName(input.ownerName);
  const subject = `You already have a ${brand.name} account`;
  const list = input.dashboards;

  const text = [
    `Hi ${name},`,
    '',
    `Someone, probably you, just signed up with ${brand.name} using this email address. You already have an account, so we have not created a new one or changed your password.`,
    '',
    ...(list.length
      ? ['Sign in with your existing password:', ...list.map((d) => `  ${d.name}: ${d.url}`)]
      : ['Reply to the person who set up your account if you need a hand signing in.']),
    '',
    'If this was not you, you can ignore this email.',
    '',
    `The ${brand.name} team`,
  ].join('\n');

  const html = layout(
    'You already have an account',
    p(`Hi ${esc(name)},`) +
      p(
        `Someone, probably you, just signed up with ${esc(brand.name)} using this email address. You already have an account, so we have not created a new one or changed your password.`,
      ) +
      (list.length
        ? p('Sign in with your existing password:') +
          list
            .map((d) => p(`<b>${esc(d.name)}</b><br><a href="${esc(d.url)}" style="color:#1d4ed8">${esc(d.url)}</a>`))
            .join('')
        : '') +
      p('If this was not you, you can ignore this email.') +
      p(`The ${esc(brand.name)} team`),
  );

  return { to: input.to, subject, text, html };
}
