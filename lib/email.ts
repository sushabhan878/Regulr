/**
 * Sending email. Two providers:
 *
 *   resend   used whenever RESEND_API_KEY is set (https://resend.com). Plain
 *            fetch, so it runs the same on Node and on Cloudflare Workers.
 *   console  development only: prints the message to the server log.
 *
 * In production with no key nothing is sent and the call reports failure.
 * Development can use the console provider to inspect test messages.
 */
import { brand } from '@/lib/brand';
import { platformDomain } from '@/lib/hostnames';

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Optional SMTP headers (e.g. Message-ID, In-Reply-To, References for threading). */
  headers?: Record<string, string>;
};

export type SendResult = { ok: boolean; provider: string; detail?: string; providerId?: string };

/** `Brand <no-reply@domain>`, unless EMAIL_FROM says otherwise. */
export function fromAddress(): string {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  return `${brand.name} <no-reply@${platformDomain() ?? 'example.com'}>`;
}

export async function sendEmail(email: Email): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (key) return resend(key, email);
  if (process.env.NODE_ENV !== 'production') return consoleProvider(email);
  console.error('[email] RESEND_API_KEY is not set: email not sent');
  return { ok: false, provider: 'none', detail: 'not_configured' };
}

async function resend(key: string, email: Email): Promise<SendResult> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: fromAddress(),
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
        ...(email.headers ? { headers: email.headers } : {}),
      }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null) as { id?: string } | null;
      return { ok: true, provider: 'resend', providerId: data?.id };
    }
    // Resend explains itself in the body (unverified domain, bad key, ...).
    // Provider responses may include recipient data. Keep only the status.
    const detail = `HTTP ${res.status}`;
    console.error(`[email:resend] ${res.status} ${detail}`);
    return { ok: false, provider: 'resend', detail };
  } catch (err) {
    console.error('[email:resend] request failed', err);
    return { ok: false, provider: 'resend', detail: 'network_error' };
  }
}

function consoleProvider(email: Email): SendResult {
  // eslint-disable-next-line no-console
  console.log(
    `\n┌─ EMAIL (console provider, development only) ─────────\n` +
      `│ from:    ${fromAddress()}\n│ to:      ${email.to}\n│ subject: ${email.subject}\n│\n` +
      email.text
        .split('\n')
        .map((line) => `│ ${line}`)
        .join('\n') +
      `\n└──────────────────────────────────────────────\n`,
  );
  return { ok: true, provider: 'console' };
}

/** True when emails only print to the log (development without a key). */
export const emailIsConsoleOnly = () => process.env.NODE_ENV !== 'production' && !process.env.RESEND_API_KEY;
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY) || emailIsConsoleOnly();

// Resend's send API returns a resource ID, not the SMTP Message-ID.
export async function getSentMessageId(providerId: string): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  try {
    const response = await fetch('https://api.resend.com/emails/' + encodeURIComponent(providerId), {
      headers: { authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      console.warn('[bill] Resend message lookup failed', response.status);
      return null;
    }
    const data = await response.json() as { message_id?: string };
    const id = data.message_id?.trim().replace(/^<|>$/g, '');
    if (id && /^[^<>@\s]+@[^<>@\s]+$/.test(id)) return `<${id}>`;
  } catch {
    console.warn('[bill] Could not retrieve the original Message-ID');
  }
  return null;
}
