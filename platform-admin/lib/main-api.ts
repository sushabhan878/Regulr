/**
 * Calls to the restaurant app's internal API, signed with PLATFORM_API_SECRET.
 * See lib/platform/internal-auth.ts in the restaurant app for the other end;
 * the two signing recipes must match.
 */
import { createHmac } from 'node:crypto';
import type { Operator } from './session';

export class MainApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export async function callMain<T>(path: string, body: Record<string, unknown>, actor: Operator): Promise<T> {
  const base = (process.env.MAIN_APP_URL ?? '').replace(/\/$/, '');
  const secret = process.env.PLATFORM_API_SECRET ?? '';
  if (!base || secret.length < 32) {
    throw new MainApiError(500, 'MAIN_APP_URL and PLATFORM_API_SECRET must be set. See .env.example.');
  }

  const url = new URL(`/api/internal/platform${path}`, base);
  const payload = JSON.stringify({ ...body, actor: { id: actor.id, email: actor.email } });
  const ts = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac('sha256', secret).update(`${ts}.POST.${url.pathname}.${payload}`).digest('hex');

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-platform-timestamp': ts,
        'x-platform-signature': signature,
      },
      body: payload,
      cache: 'no-store',
    });
  } catch {
    throw new MainApiError(502, `Could not reach the restaurant app at ${base}.`);
  }

  const json = (await res.json().catch(() => null)) as
    | ({ message?: string; fields?: Record<string, string> } & T)
    | null;
  if (!res.ok) {
    const message =
      res.status === 404 && !json?.fields
        ? 'The restaurant app refused the request. Check that PLATFORM_API_SECRET is the same in both apps.'
        : json?.message ?? `The restaurant app answered ${res.status}.`;
    throw new MainApiError(res.status, message, json?.fields);
  }
  return json as T;
}
