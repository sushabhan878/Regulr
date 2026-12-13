/**
 * Signed, httpOnly session cookies for both audiences.
 *
 * Uses `jose` (Web Crypto) so the same code runs in middleware (edge) and in
 * route handlers (node). No session table: the cookie is the session.
 */
import { SignJWT, jwtVerify } from 'jose';

export const ADMIN_COOKIE = 'rm_admin';
export const CUSTOMER_COOKIE = 'rm_guest';
export const TABLE_COOKIE = 'rm_table';
export const DEVICE_COOKIE = 'rm_device';

const ADMIN_TTL_SECONDS = 8 * 60 * 60; // 8h, per the PRD
const GUEST_TTL_SECONDS = 180 * 24 * 60 * 60; // 180d - returning guests skip OTP

/**
 * The admin session names both the person and the one restaurant this session
 * is working in. The tenant lives in the signed cookie, not in an environment
 * variable, so two owners on the same deployment cannot reach each other's
 * data: every admin query is scoped by `restaurantId` from here.
 *
 * Someone who holds several restaurants gets one session per restaurant and
 * switches, which re-signs the cookie.
 */
export type AdminSession = {
  /** The user row's id. */
  sub: string;
  email: string;
  name?: string;
  restaurantId: string;
  restaurantSlug: string;
  role: 'owner' | 'manager' | 'staff';
  /** The platform operator, who may open any restaurant. */
  platform?: boolean;
  /** Issued-at, filled in by the signer. Used to refuse stale sessions. */
  iat?: number;
};
export type CustomerSession = {
  sub: string; // customer id
  mobile: string;
  name: string;
  restaurantId: string;
};

/**
 * The signing key. Derived from SESSION_SECRET rather than being it, so the
 * same configured value can also pepper OTP hashes without the two sharing a
 * key. See lib/secrets.ts.
 *
 * Derived here with Web Crypto, not node:crypto, because this module also runs
 * in the edge middleware.
 */
let cachedKey: Uint8Array | null = null;

async function secret(): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;

  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error('SESSION_SECRET must be set to at least 32 characters.');
  }

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(s),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('qr-menu:v1:session'));
  cachedKey = new Uint8Array(sig);
  return cachedKey;
}

async function sign(payload: Record<string, unknown>, ttl: number, aud: string) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setAudience(aud)
    .setExpirationTime(`${ttl}s`)
    .sign(await secret());
}

async function verify<T>(token: string | undefined, aud: string): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await secret(), { audience: aud });
    return payload as unknown as T;
  } catch {
    return null;
  }
}

/* -------------------------------- admin --------------------------------- */

export const signAdminToken = (session: AdminSession) =>
  sign({ ...session }, ADMIN_TTL_SECONDS, 'admin');

export async function verifyAdminToken(token?: string): Promise<AdminSession | null> {
  const payload = await verify<AdminSession>(token, 'admin');
  // A cookie signed before owner accounts existed carries no tenant. It is
  // valid JWT but useless, and treating it as a session would scope queries to
  // `undefined`. Reject it: the owner signs in once more.
  if (!payload?.sub || !payload.restaurantId) return null;
  return payload;
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: ADMIN_TTL_SECONDS,
};

/* ------------------------------- handoff --------------------------------- */

/**
 * A one-minute ticket that turns into a dashboard session on the restaurant's
 * own admin address. The platform console lives on another domain and cannot
 * set a cookie here, so it sends the browser across with one of these. The
 * `jti` is spent on first use (see /api/admin/handoff).
 */
export type HandoffClaims = { sub: string; restaurantId: string; jti: string };

export const signHandoffToken = (claims: HandoffClaims) =>
  sign({ ...claims }, 60, 'handoff');

export async function verifyHandoffToken(token?: string): Promise<HandoffClaims | null> {
  const payload = await verify<HandoffClaims>(token, 'handoff');
  return payload?.sub && payload.restaurantId && payload.jti ? payload : null;
}

/* ------------------------------- customer -------------------------------- */

export const signCustomerToken = (s: CustomerSession) =>
  sign({ ...s }, GUEST_TTL_SECONDS, 'guest');

export const verifyCustomerToken = (token?: string) =>
  verify<CustomerSession>(token, 'guest');

export const customerCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: GUEST_TTL_SECONDS,
};

/** Table + device ids are not secrets, but there is no reason to expose them. */
export const plainCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 12 * 60 * 60,
};
