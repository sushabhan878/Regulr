/**
 * Pluggable SMS sender. `console` prints the code to the server log, which is
 * what you want in development and while DLT registration is pending.
 *
 * Free / low-cost options that work with this interface:
 *   - fast2sms  (India, free trial credits, DLT required for promo routes)
 *   - msg91     (India, DLT template id required)
 *   - twilio    (global, free trial credits)
 */
type SendResult = { ok: boolean; provider: string; detail?: string };

export async function sendSms(mobile: string, body: string): Promise<SendResult> {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();

  try {
    switch (provider) {
      case 'fast2sms':
        return await fast2sms(mobile, body);
      case 'msg91':
        return await msg91(mobile, body);
      case 'twilio':
        return await twilio(mobile, body);
      default:
        return consoleProvider(mobile, body);
    }
  } catch (err) {
    console.error(`[sms:${provider}] send failed`, err);
    return { ok: false, provider, detail: 'provider_error' };
  }
}

function consoleProvider(mobile: string, body: string): SendResult {
  // eslint-disable-next-line no-console
  console.log(
    `\n┌─ SMS (console provider) ─────────────────\n` +
      `│ to:   +${mobile}\n│ text: ${body}\n` +
      `└─────────────────────────────────────\n`,
  );
  return { ok: true, provider: 'console' };
}

async function fast2sms(mobile: string, body: string): Promise<SendResult> {
  const key = process.env.SMS_PROVIDER_KEY;
  if (!key) return { ok: false, provider: 'fast2sms', detail: 'missing_key' };
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: { authorization: key, 'content-type': 'application/json' },
    body: JSON.stringify({
      route: 'q',
      message: body,
      language: 'english',
      numbers: mobile.replace(/^91/, ''),
    }),
  });
  return { ok: res.ok, provider: 'fast2sms', detail: res.ok ? undefined : await res.text() };
}

async function msg91(mobile: string, body: string): Promise<SendResult> {
  const key = process.env.SMS_PROVIDER_KEY;
  const sender = process.env.SMS_SENDER_ID;
  const template = process.env.SMS_TEMPLATE_ID;
  if (!key || !sender) return { ok: false, provider: 'msg91', detail: 'missing_key' };

  // Template route (DLT compliant) when a template id is configured.
  if (template) {
    const code = body.match(/\d{6}/)?.[0] ?? '';
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: { authkey: key, 'content-type': 'application/json' },
      body: JSON.stringify({
        template_id: template,
        sender,
        recipients: [{ mobiles: mobile, OTP: code }],
      }),
    });
    return { ok: res.ok, provider: 'msg91', detail: res.ok ? undefined : await res.text() };
  }

  const url = new URL('https://api.msg91.com/api/sendhttp.php');
  url.searchParams.set('authkey', key);
  url.searchParams.set('mobiles', mobile);
  url.searchParams.set('message', body);
  url.searchParams.set('sender', sender);
  url.searchParams.set('route', '4');
  url.searchParams.set('country', '91');
  const res = await fetch(url, { method: 'GET' });
  return { ok: res.ok, provider: 'msg91' };
}

async function twilio(mobile: string, body: string): Promise<SendResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from)
    return { ok: false, provider: 'twilio', detail: 'missing_key' };

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: `+${mobile}`, From: from, Body: body }),
    },
  );
  return { ok: res.ok, provider: 'twilio', detail: res.ok ? undefined : await res.text() };
}

/** True when codes are only being logged, so the UI can say so in dev. */
export const smsIsConsoleOnly = () =>
  (process.env.SMS_PROVIDER || 'console').toLowerCase() === 'console';
