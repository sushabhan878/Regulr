/** Copied from the restaurant app's lib/platform/slug-rules.ts. Keep the two in step. */
/**
 * Pure rules, no database: shared by the server and the forms in the browser.
 *
 * The address a restaurant is reached at: `spice-route` in
 * menu-spice-route.<platform>.
 *
 * Chosen once and kept for good. It is printed into the QR code on every
 * table, so renaming it later means reprinting every one of them. The signup
 * form says so before anyone pays.
 */
const isHostSafeSlug = (slug: string) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug);

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

/**
 * Names the platform itself needs, or that would read as if they were ours:
 * `admin-support.<platform>` looks like a page of the platform, not a
 * restaurant called Support.
 */
const RESERVED = new Set([
  'admin', 'api', 'app', 'assets', 'billing', 'blog', 'cdn', 'console',
  'dashboard', 'demo', 'dev', 'docs', 'email', 'ftp', 'help', 'home', 'info',
  'login', 'mail', 'menu', 'my', 'new', 'ns1', 'ns2', 'official', 'pay',
  'payments', 'platform', 'portal', 'pricing', 'root', 'sales', 'secure',
  'signup', 'site', 'smtp', 'staging', 'static', 'status', 'store', 'support',
  'system', 'team', 'test', 'webmail', 'www',
]);

/** Turn a restaurant name into a suggested address. */
export function suggestSlug(name: string): string {
  const full = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return fitSlug(full, SLUG_MAX);
}

/**
 * Shorten an address to `max` characters, at a word boundary when there is
 * one: `old-delhi`, not `old-de`.
 */
export function fitSlug(slug: string, max: number): string {
  if (slug.length <= max) return slug;
  const cut = slug.lastIndexOf('-', max);
  return (cut >= SLUG_MIN ? slug.slice(0, cut) : slug.slice(0, max)).replace(/-+$/, '');
}

/** The rule check alone, no database. Null when the shape is fine. */
export function slugProblem(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters.`;
  if (slug.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters.`;
  if (!isHostSafeSlug(slug) || slug.includes('--')) {
    return 'Use lower-case letters, digits and single hyphens, starting and ending with a letter or digit.';
  }
  if (RESERVED.has(slug)) return 'That address is reserved. Try another.';
  return null;
}
