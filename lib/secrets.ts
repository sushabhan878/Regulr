/**
 * Purpose-separated keys derived from one configured secret.
 *
 * SESSION_SECRET used to do two unrelated jobs: sign session JWTs and pepper
 * the stored OTP hashes. One key for two purposes is worth avoiding even when
 * no attack is obvious - it means a value leaked or rotated in one place has
 * consequences in the other, and it makes reasoning about either harder.
 *
 * Rather than ask for more environment variables, each purpose gets its own
 * key derived from the configured one by HMAC with a fixed label. The keys are
 * independent: learning one tells you nothing about the root secret or the
 * others.
 */
import { createHmac } from 'node:crypto';

export type Purpose = 'session' | 'otp';

const cache = new Map<Purpose, Buffer>();

function root(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error('SESSION_SECRET must be set to at least 32 characters.');
  }
  return s;
}

/** A 32-byte key for one purpose. Deterministic, so it survives a restart. */
export function keyFor(purpose: Purpose): Buffer {
  const hit = cache.get(purpose);
  if (hit) return hit;
  const key = createHmac('sha256', root())
    .update(`qr-menu:v1:${purpose}`)
    .digest();
  cache.set(purpose, key);
  return key;
}

/**
 * The OTP pepper, as hex.
 *
 * Note for upgrades: changing SESSION_SECRET changes this too, so any code
 * already sent becomes unverifiable. The window is five minutes, which is why
 * this is fine on deploy, and why a guest in the middle of signing in simply
 * asks for another code.
 */
export const otpPepper = () => keyFor('otp').toString('hex');
