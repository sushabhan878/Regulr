/**
 * The password a self-signup owner receives by email: 8 characters, letters
 * and digits, at least one of each.
 *
 * Shorter than the 10 a person must choose (lib/password.ts), because a
 * person picks guessable words and this is random: 8 characters from 54 is
 * about 46 bits, more than the dashboard's four-word starting passwords, and
 * sign-in is rate limited. Characters that read alike in an email font
 * (0/O/o, 1/l/I) are left out so it can be typed from a phone.
 */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const ALL = LETTERS + DIGITS;
export const OWNER_PASSWORD_LENGTH = 8;

/** Uniform pick from `chars`, without modulo bias. */
function pick(chars: string): string {
  const limit = 256 - (256 % chars.length);
  const byte = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(byte);
    if (byte[0] < limit) return chars[byte[0] % chars.length];
  }
}

export function generateOwnerPassword(): string {
  for (;;) {
    const password = Array.from({ length: OWNER_PASSWORD_LENGTH }, () => pick(ALL)).join('');
    if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) return password;
  }
}
