/**
 * Hostname shapes: what the platform's own addresses look like, and how to
 * read a tenant back out of one.
 *
 * Three surfaces share one shape - `menu-`, `admin-` and `site-` - so adding
 * the public website needed no new pattern, no new certificate and no new
 * DNS record beyond the wildcard that was already there.
 *
 * Pure string work, no database and no Node APIs, so the edge middleware can
 * use it as-is.
 *
 * ---------------------------------------------------------------------------
 * Why the default pattern is `menu-<slug>.<platform>` and not
 * `menu.<slug>.<platform>`
 * ---------------------------------------------------------------------------
 * A wildcard TLS certificate covers exactly one label. `*.example.com` matches
 * `menu-spice-route.example.com` but NOT `menu.spice-route.example.com`, which
 * is two labels deep. Let's Encrypt will not issue `*.*.example.com` at all,
 * and Vercel's wildcard domains are single-label for the same reason - so the
 * nested shape would need a certificate per restaurant, issued by hand at
 * signup, which is exactly the manual step a SaaS cannot have.
 *
 * So:
 *   flat (default)  menu-spice-route.example.com    one `*.example.com` cert
 *   sub             spice-route.menu.example.com    one cert per surface:
 *                                                   `*.menu.example.com` and
 *                                                   `*.admin.example.com`
 *   nested          menu.spice-route.example.com    needs a wildcard per
 *                                                   tenant - only pick this if
 *                                                   you have a certificate
 *                                                   manager that issues them
 *
 * A custom domain the owner connects is unaffected by any of this:
 * `menu.theirplace.com` is one label under their own domain, so their own
 * certificate covers it.
 */

export type Surface = 'menu' | 'admin' | 'site';

/** Prefix labels that name a surface rather than a restaurant. */
const SURFACES = new Set<Surface>(['menu', 'admin', 'site']);

const asSurface = (v: string): Surface | null =>
  SURFACES.has(v as Surface) ? (v as Surface) : null;

export type HostPattern = 'flat' | 'sub' | 'nested';

/** What a hostname turned out to mean. */
export type HostRole =
  /** A platform address naming one restaurant by slug. */
  | { kind: 'tenant'; surface: Surface; slug: string }
  /** The shared admin address, with no restaurant named: login picks one. */
  | { kind: 'portal'; surface: 'admin' }
  /** The bare platform domain - the marketing side, or whatever sits there. */
  | { kind: 'platform' }
  /** Local development, where one origin serves both surfaces. */
  | { kind: 'local' }
  /** Not ours. Might still be a custom domain; that needs the database. */
  | { kind: 'foreign'; hostname: string };

/* -------------------------------- config --------------------------------- */

export const platformDomain = () =>
  (process.env.PLATFORM_DOMAIN || '').trim().toLowerCase().replace(/\.$/, '');

export function hostPattern(): HostPattern {
  const raw = (process.env.HOST_PATTERN || 'flat').trim().toLowerCase();
  return raw === 'sub' || raw === 'nested' ? raw : 'flat';
}

/** Strip the port and any trailing dot, and lower-case. */
export function normalizeHost(host: string | null | undefined): string {
  if (!host) return '';
  const value = host.trim().toLowerCase();
  if (value.startsWith('[')) return value.slice(0, value.indexOf(']') + 1);
  return value === '::1' ? value : value.split(':')[0].replace(/\.$/, '');
}

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]', '::1', '0.0.0.0']);

export const isLocalHost = (host: string) =>
  LOCAL.has(host) || host.endsWith('.localhost');

/**
 * A slug that is safe in a hostname label: lower-case letters, digits and
 * single hyphens. Anything else could not be reached anyway, and letting it
 * through would mean a slug could smuggle a dot and impersonate another host.
 */
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export const isHostSafeSlug = (slug: string) => SLUG.test(slug);

/* ------------------------------ building --------------------------------- */

/** The platform's hostname for one restaurant and surface. */
export function platformHost(
  slug: string,
  surface: Surface,
  pattern: HostPattern = hostPattern(),
  domain: string = platformDomain(),
): string | null {
  if (!domain || !isHostSafeSlug(slug)) return null;
  switch (pattern) {
    case 'sub':
      return `${slug}.${surface}.${domain}`;
    case 'nested':
      return `${surface}.${slug}.${domain}`;
    default:
      return `${surface}-${slug}.${domain}`;
  }
}

/** The shared admin address, where an owner can sign in without knowing a slug. */
export function portalHost(domain: string = platformDomain()): string | null {
  return domain ? `admin.${domain}` : null;
}

/* ------------------------------ reading ---------------------------------- */

/**
 * Read a hostname. Knows only the platform's own shapes; a `foreign` result is
 * the caller's cue to look in the `domains` table.
 */
export function readHost(
  rawHost: string | null | undefined,
  pattern: HostPattern = hostPattern(),
  domain: string = platformDomain(),
): HostRole {
  const host = normalizeHost(rawHost);
  if (!host) return { kind: 'foreign', hostname: '' };

  // Development: one origin serves the guest app and the dashboard, which is
  // what `npm start` gives you. `menu.localhost` and `admin.localhost` also
  // work, for testing the split without any DNS.
  if (isLocalHost(host)) {
    const label = host.endsWith('.localhost')
      ? asSurface(host.slice(0, -'.localhost'.length))
      : null;
    if (label) return { kind: 'tenant', surface: label, slug: devSlug() };
    return { kind: 'local' };
  }

  if (!domain) return { kind: 'foreign', hostname: host };
  if (host === domain || host === `www.${domain}`) return { kind: 'platform' };
  if (!host.endsWith(`.${domain}`)) return { kind: 'foreign', hostname: host };

  // What is left is the part in front of the platform domain.
  const prefix = host.slice(0, -(domain.length + 1));
  if (!prefix) return { kind: 'platform' };

  if (prefix === 'admin') return { kind: 'portal', surface: 'admin' };
  if (prefix === 'menu' || prefix === 'site') {
    // `menu.<platform>` and `site.<platform>` name no restaurant, so there is
    // nothing to serve. Only `admin.<platform>` means something on its own:
    // it is the shared portal, where signing in picks the restaurant.
    return { kind: 'platform' };
  }

  const parsed = readPrefix(prefix, pattern);
  return parsed ?? { kind: 'foreign', hostname: host };
}

function readPrefix(prefix: string, pattern: HostPattern): HostRole | null {
  const labels = prefix.split('.');

  if (pattern === 'sub') {
    // <slug>.<surface>
    if (labels.length !== 2) return null;
    const [slug, label] = labels;
    const surface = asSurface(label);
    if (!surface) return null;
    return isHostSafeSlug(slug) ? { kind: 'tenant', surface, slug } : null;
  }

  if (pattern === 'nested') {
    // <surface>.<slug>
    if (labels.length !== 2) return null;
    const [label, slug] = labels;
    const surface = asSurface(label);
    if (!surface) return null;
    return isHostSafeSlug(slug) ? { kind: 'tenant', surface, slug } : null;
  }

  // flat: <surface>-<slug>, one label only
  if (labels.length !== 1) return null;
  const m = /^(menu|admin|site)-(.+)$/.exec(prefix);
  if (!m) return null;
  const [, label, slug] = m;
  const surface = asSurface(label);
  if (!surface) return null;
  return isHostSafeSlug(slug) ? { kind: 'tenant', surface, slug } : null;
}

const devSlug = () => process.env.RESTAURANT_SLUG || 'demo';

/* ------------------------- custom domain helpers -------------------------- */

/** Where the owner must put the TXT record, and what goes in it. */
export const verificationRecord = (hostname: string, token: string) => ({
  name: `_qrmenu.${hostname}`,
  type: 'TXT' as const,
  value: `qrmenu-verification=${token}`,
});

/**
 * Is this something an owner may claim?
 *
 * The platform's own domain is refused: a row for `admin.<platform>` would let
 * one tenant answer for the shared portal.
 */
export function customDomainProblem(
  hostname: string,
  domain: string = platformDomain(),
): string | null {
  const host = normalizeHost(hostname);
  if (!host) return 'Enter a domain name.';
  if (host.length > 253) return 'That domain name is too long.';
  if (!/^[a-z0-9.-]+$/.test(host)) {
    return 'Use only letters, digits, dots and hyphens.';
  }
  const labels = host.split('.');
  if (labels.length < 2) return 'Include the full domain, like menu.yourplace.com.';
  if (labels.some((l) => !isHostSafeSlug(l))) {
    return 'Each part must start and end with a letter or digit.';
  }
  if (isLocalHost(host)) return 'That is a local address, not a public domain.';
  if (domain && (host === domain || host.endsWith(`.${domain}`))) {
    return `${domain} addresses are managed for you - connect a domain you own instead.`;
  }
  return null;
}
