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
<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f7f2ec;font-family:Arial,Helvetica,sans-serif;color:#382920">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f7f2ec">
<tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;border-radius:20px;table-layout:fixed">
<tr><td bgcolor="#27150e" style="padding:28px 6%;background-image:linear-gradient(115deg,#160f0b 15%,#48200d 70%,#b5410b);border-radius:20px 20px 0 0">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="https://regulr.studio/regulr-email.png" width="38" height="38" alt="" style="display:block;border:0"></td>
<td style="padding-left:10px;color:#fff5e9;font-size:24px;font-weight:700;letter-spacing:-1px">${esc(brand.name)}</td>
</tr></table>
<h1 style="margin:24px 0 0;font-size:26px;line-height:1.22;letter-spacing:-0.6px;color:#fff8ee;overflow-wrap:anywhere">${esc(title)}</h1>
</td></tr>
<tr><td height="5" bgcolor="#ff6224" style="background-image:linear-gradient(90deg,#ffb830,#ff5a1a);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:26px 6% 14px;overflow-wrap:anywhere">
${body}
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#736355">This email was sent from a no-reply address.</p>
</td></tr>
</table>
</body></html>`;
}

const p = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${html}</p>`;

function button(href: string, label: string): string {
  return `<p style="margin:22px 0"><a href="${esc(href)}" style="display:inline-block;background-color:#ff712c;background-image:linear-gradient(110deg,#ffae32,#ff6224);color:#1a0b02;text-decoration:none;font-weight:700;font-size:15px;padding:15px 22px;border-radius:12px">${esc(label)}</a></p>`;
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
        `Welcome to ${esc(brand.name)}! Choose a password to open your restaurant dashboard.`,
      ) +
      button(input.setupUrl, 'Choose your password') +
      '<p style="margin:-8px 0 20px;color:#796454;font-size:13px;line-height:1.5">This link works once and expires in 48 hours.</p>' +
      p(
        `Sign in to <a href="${esc(input.dashboardUrl)}" style="color:#ae3908;font-weight:600">your dashboard</a> with <a style="color:#ae3908;word-break:break-all" href="mailto:${esc(input.to)}">${esc(input.to)}</a>.`,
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
            .map((d) => p(`<b>${esc(d.name)}</b><br><a href="${esc(d.url)}" style="color:#ae3908">${esc(d.url)}</a>`))
            .join('')
        : '') +
      p('If this was not you, you can ignore this email.') +
      p(`The ${esc(brand.name)} team`),
  );

  return { to: input.to, subject, text, html };
}
