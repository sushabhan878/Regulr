/**
 * The console's signed cookie: jose only, no database and no Node APIs, so
 * the edge middleware can check it. lib/session.ts adds the database check.
 */
import { SignJWT } from 'jose/jwt/sign';
import { jwtVerify } from 'jose/jwt/verify';

export type Operator = { id: string; email: string; name: string | null };

export const COOKIE = 'pa_session';
const TTL_SECONDS = 12 * 60 * 60;

const key = () => {
  const s = process.env.SESSION_SECRET ?? '';
  if (s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters. See .env.example.');
  return new TextEncoder().encode(s);
};

export async function signSession(op: Operator): Promise<string> {
  return new SignJWT({ email: op.email, name: op.name })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(op.id)
    .setIssuedAt()
    .setAudience('platform-console')
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(key());
}

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: TTL_SECONDS,
};

/** Signature only: cheap enough for middleware, which cannot reach the database. */
export async function readToken(token: string | undefined): Promise<{ sub: string; iat: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { audience: 'platform-console' });
    return payload.sub && payload.iat ? { sub: payload.sub, iat: payload.iat } : null;
  } catch {
    return null;
  }
}
