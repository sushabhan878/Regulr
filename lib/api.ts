/** Shared helpers so every route handler answers in the same shape. */
import { NextResponse } from 'next/server';
import { ZodError, type ZodSchema } from 'zod';

export type ApiError = {
  error: string;
  message: string;
  fields?: Record<string, string>;
};

export const ok = <T>(data: T, init?: ResponseInit) =>
  NextResponse.json(data, init);

export const fail = (
  status: number,
  error: string,
  message: string,
  fields?: Record<string, string>,
) => NextResponse.json<ApiError>({ error, message, fields }, { status });

export const badRequest = (message: string, fields?: Record<string, string>) =>
  fail(400, 'bad_request', message, fields);

export const unauthorized = (message = 'Please log in again.') =>
  fail(401, 'unauthorized', message);

export const notFound = (message = 'Not found.') => fail(404, 'not_found', message);

export const tooMany = (message: string, retryAfterSeconds?: number) =>
  NextResponse.json<ApiError>(
    { error: 'rate_limited', message },
    {
      status: 429,
      headers: retryAfterSeconds
        ? { 'Retry-After': String(Math.ceil(retryAfterSeconds)) }
        : undefined,
    },
  );

export const serverError = (message = 'Something went wrong. Please try again.') =>
  fail(500, 'server_error', message);

const MAX_JSON_BYTES = 64 * 1024;

/** Flatten a ZodError into { fieldName: firstMessage }. */
export function fieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Parse a JSON body against a schema, returning a ready-made 400 on failure. */
export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>,
): Promise<{ data: T; response?: never } | { data?: never; response: NextResponse }> {
  let raw: unknown;
  const tooLarge = () => fail(413, 'body_too_large', 'This form is too large to save.');
  if (Number(req.headers.get('content-length')) > MAX_JSON_BYTES) {
    return { response: tooLarge() };
  }
  const reader = req.body?.getReader();
  if (!reader) return { response: badRequest('Expected a JSON body.') };

  try {
    let bytes = 0;
    let json = '';
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => {});
        return { response: tooLarge() };
      }
      json += decoder.decode(value, { stream: true });
    }
    raw = JSON.parse(json + decoder.decode());
  } catch {
    return { response: badRequest('Expected a JSON body.') };
  } finally {
    reader.releaseLock();
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error);
    return {
      response: badRequest(
        Object.values(fields)[0] ?? 'Please check the form.',
        fields,
      ),
    };
  }
  return { data: parsed.data };
}

/** Wrap a handler so an unexpected throw becomes a 500 rather than a crash. */
export function handler<A extends unknown[], R extends Response>(
  fn: (...args: A) => Promise<R>,
) {
  return async (...args: A): Promise<R | NextResponse> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ZodError) {
        const fields = fieldErrors(err);
        return badRequest(Object.values(fields)[0] ?? 'Invalid input.', fields);
      }
      console.error('[api] unhandled error', err);
      return serverError();
    }
  };
}
