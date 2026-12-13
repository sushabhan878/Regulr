/** The verification code email a guest gets at the table. */
import type { Email } from '@/lib/email';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function otpEmail(input: { to: string; code: string; restaurantName: string; minutes: number }): Email {
  const subject = `${input.code} is your code for ${input.restaurantName}`;
  const text = [
    `Your verification code for ${input.restaurantName} is:`,
    '',
    `    ${input.code}`,
    '',
    `It expires in ${input.minutes} minutes. Do not share it with anyone.`,
    '',
    'If you did not ask for this code, you can ignore this email.',
  ].join('\n');
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td>
<p style="margin:0 0 12px;font-size:15px;line-height:1.6">Your verification code for <b>${esc(input.restaurantName)}</b> is:</p>
<p style="margin:0 0 16px;font-family:Consolas,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:8px">${esc(input.code)}</p>
<p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#374151">It expires in ${input.minutes} minutes. Do not share it with anyone.</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280">If you did not ask for this code, you can ignore this email.</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
  return { to: input.to, subject, text, html };
}
