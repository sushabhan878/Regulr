/** The verification code email a guest gets at the table. */
import type { Email } from '@/lib/email';

import { esc, orderSystem, guestEmail } from './guest-email';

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
    '',
    orderSystem,
  ].join('\n');
  const html = guestEmail(
    input.restaurantName,
    'Email verification',
    `<tr><td class="section" align="center" style="padding:28px 24px">
<h2 style="margin:0;font-size:22px">Verify your email</h2>
<p style="margin:6px 0 20px;color:#b0a497">Enter this code on the ordering page.</p>
<div style="background:#3a1d0e;border-radius:12px;padding:18px 0">
<div style="font:bold 32px/1.3 Consolas,monospace;letter-spacing:5px;padding-left:5px;color:#ffb830;white-space:nowrap">${esc(input.code)}</div>
<div style="margin-top:6px;color:#f7f0e6;font-size:14px">Expires in ${input.minutes} minutes</div>
</div>
<p style="margin:18px 0 0">Keep this code private. Don’t share it with anyone.</p>
</td></tr>`,
    'If you didn’t request this code, you can ignore this email.',
  );

  return { to: input.to, subject, text, html };
}
