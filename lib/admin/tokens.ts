import { randomBytes } from 'node:crypto';

/** Unguessable, URL-safe, short enough for a QR code to stay readable. */
export const randomToken = (bytes = 10) =>
  randomBytes(bytes).toString('base64url');
