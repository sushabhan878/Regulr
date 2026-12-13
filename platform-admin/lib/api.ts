/** Shared pieces for this app's route handlers. */
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { MainApiError } from './main-api';
import { currentOperator, type Operator } from './session';

export const fail = (status: number, message: string, fields?: Record<string, string>) =>
  NextResponse.json({ message, fields }, { status });

/**
 * A guarded route: same-origin only, a live operator, a parsed body. Errors
 * from the restaurant app come back to the browser with their own message.
 */
export function route<T>(
  schema: ZodType<T> | null,
  fn: (ctx: { op: Operator; data: T; params: Record<string, string>; req: Request }) => Promise<Response>,
) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      // The cookie is SameSite=Strict already; this is the second lock.
      const origin = req.headers.get('origin');
      if (req.method !== 'GET' && origin && new URL(origin).host !== req.headers.get('host')) {
        return fail(403, 'Cross-site request refused.');
      }

      const op = await currentOperator();
      if (!op) return fail(401, 'Your session ended. Sign in again.');

      let data = undefined as T;
      if (schema) {
        const parsed = schema.safeParse(await req.json().catch(() => ({})));
        if (!parsed.success) {
          const fields: Record<string, string> = {};
          for (const issue of parsed.error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
          return fail(400, Object.values(fields)[0] ?? 'Check the form.', fields);
        }
        data = parsed.data;
      }

      return await fn({ op, data, params: await ctx.params, req });
    } catch (err) {
      if (err instanceof MainApiError) return fail(err.status >= 500 ? 502 : err.status, err.message, err.fields);
      console.error('[console] unhandled', err);
      return fail(500, 'Something went wrong. Try again.');
    }
  };
}

/** Best-effort client IP. Vercel overwrites x-forwarded-for, so the first entry is real there. */
export const clientIp = (req: Request) =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
