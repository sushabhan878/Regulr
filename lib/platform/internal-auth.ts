/**
 * The internal API the platform console (a separate app, on Vercel) calls.
 *
 * The console reads the shared database directly, but every WRITE that the
 * guest side must notice - a new restaurant, a suspension, a set-password link
 * - goes through here. Two reasons:
 *
 *   1. One copy of the setup logic. `provisionRestaurant()` lives in this app
 *      because the self-signup flow on the landing page needs it too.
 *   2. Caches. This app caches restaurant rows for minutes. A suspension
 *      written straight to the database from another app would leave the menu
 *      up until that cache expired; done here, `revalidateTag` clears it.
 *
 * Each request is signed with PLATFORM_API_SECRET, shared by the two apps:
 *
 *   x-platform-timestamp: <unix seconds>
 *   x-platform-signature: hex(HMAC-SHA256(secret, `${ts}.${METHOD}.${path}.${body}`))
 *
 * Requests older than five minutes are refused, so a captured request cannot
 * be replayed later. Without the secret configured the API does not exist.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextResponse } from 'next/server';
import type { ZodSchema } from 'zod';
import { badRequest, fail, fieldErrors, handler } from '@/lib/api';

const MAX_SKEW_SECONDS = 300;
const MAX_BODY_BYTES = 64 * 1024;

const secret = () => process.env.PLATFORM_API_SECRET ?? '';

export function sign(ts: string, method: string, path: string, body: string, key = secret()) {
  return createHmac('sha256', key).update(`${ts}.${method.toUpperCase()}.${path}.${body}`).digest('hex');
}

function verified(req: Request, body: string): boolean {
  const key = secret();
  if (key.length < 32) return false;

  const ts = req.headers.get('x-platform-timestamp') ?? '';
  const given = req.headers.get('x-platform-signature') ?? '';
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!/^\d{9,11}$/.test(ts) || !(age <= MAX_SKEW_SECONDS)) return false;

  const expected = Buffer.from(sign(ts, req.method, new URL(req.url).pathname, body, key), 'hex');
  const actual = Buffer.from(given, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Who pressed the button in the console, for the audit log. */
export type Actor = { id: string; email: string };

/**
 * Wrap an internal route: check the signature on the raw body, then parse it.
 * An unsigned or badly signed request gets the same 404 as a missing route.
 */
export function internalRoute<T, P = Record<string, string>>(
  schema: ZodSchema<T>,
  fn: (data: T, params: P) => Promise<Response | NextResponse>,
) {
  return handler(async (req: Request, ctx: { params: Promise<P> }) => {
    const body = await req.text();
    if (body.length > MAX_BODY_BYTES) return fail(413, 'body_too_large', 'Too large.');
    if (!verified(req, body)) return fail(404, 'not_found', 'Not found.');

    let raw: unknown;
    try {
      raw = body ? JSON.parse(body) : {};
    } catch {
      return badRequest('Expected a JSON body.');
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const fields = fieldErrors(parsed.error);
      return badRequest(Object.values(fields)[0] ?? 'Please check the form.', fields);
    }
    return fn(parsed.data, await ctx.params);
  });
}
