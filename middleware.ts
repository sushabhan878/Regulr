import { NextResponse, type NextRequest } from 'next/server';
import { platformDomain, readHost } from '@/lib/hostnames';
import {
  HOST_ROLE_HEADER,
  SURFACE_HEADER,
  TENANT_HEADERS,
  TENANT_ID_HEADER,
  TENANT_SLUG_HEADER,
} from '@/lib/tenant-headers';
import {
  ADMIN_COOKIE,
  DEVICE_COOKIE,
  TABLE_COOKIE,
  plainCookieOptions,
  verifyAdminToken,
} from '@/lib/session';

/**
 * Five jobs, all cheap enough for the edge:
 *   1. Work out which restaurant the hostname names, and which of the two
 *      sites it is - the guest menu or the dashboard - then pin that onto the
 *      request for the pages below.
 *   2. Keep the two sites apart: the menu host must not serve the dashboard.
 *   3. Guard every /admin page and /api/admin endpoint.
 *   4. Serve the public website from a `site-` hostname, by rewriting its
 *      paths under /site - the guest app already owns `/`, so the two cannot
 *      both be a route at the same path and one of them has to be rewritten.
 *   5. Turn `?table=<qrToken>` into a cookie, clean the URL, and hand every
 *      device an anonymous id for the spin cooldown.
 *
 * The custom-domain lookup is NOT done here. It needs the database, which the
 * edge runtime cannot reach through our driver, and doing it per request would
 * put a query in front of every asset. Middleware recognises the platform's
 * own hostnames by shape alone; anything else it marks `foreign` and the page
 * layer resolves it once, cached. See lib/data/domains.ts.
 */
export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  const host = readHost(req.headers.get('host'));
  const isAdminApi = pathname.startsWith('/api/admin');
  const isAdminPage = pathname.startsWith('/admin');
  const isApi = pathname.startsWith('/api');

  /* ------------------------- keep the sites apart ------------------------ */

  // On a guest hostname the dashboard does not exist. Not a redirect to the
  // admin host: that would leak which restaurants are on the platform and
  // would send a `next=` path across origins. A plain 404 is the honest answer.
  //
  // The same holds for a `site-` hostname: the public website is not a place
  // to sign in. Until the site surface has pages of its own the guest layout's
  // `requireSurface('menu')` already 404s it, so this is the only opening left.
  if (
    host.kind === 'tenant' &&
    host.surface !== 'admin' &&
    (isAdminPage || isAdminApi)
  ) {
    return notFoundHere(req);
  }

  // No shared sign-in. Owners sign in on their own restaurant's admin address
  // (admin-<slug>.<domain>); set-password links and the console's Open
  // dashboard already go there. So the bare domain is the landing page only,
  // and admin.<domain> belongs to the platform console on Vercel: until its
  // DNS record points there, the wildcard sends it here, and it gets a 404.
  // Local development (no platform domain) keeps /admin on one origin.
  if (platformDomain()) {
    if (host.kind === 'portal' && !isAlwaysAllowed(pathname)) return notFoundHere(req);
    if (host.kind === 'platform' && (isAdminPage || isAdminApi)) return notFoundHere(req);
  }

  // On an admin hostname the guest app does not exist either, and `/` is the
  // dashboard rather than a menu.
  if (
    (host.kind === 'tenant' && host.surface === 'admin') ||
    host.kind === 'portal'
  ) {
    if (pathname === '/') return redirectTo(req, '/admin');
    if (!isAdminPage && !isApi && !isAlwaysAllowed(pathname)) {
      return notFoundHere(req);
    }
  }

  /* ---------------------------- landing page ---------------------------- */

  // The bare platform domain is the marketing side: the landing page and the
  // Get started form. Its pages live under /landing for the same reason the
  // website lives under /site - the guest app owns `/` - and are rewritten
  // there, so visitors see yourdomain.com and yourdomain.com/signup.
  if (host.kind === 'platform') {
    const target = LANDING_PATHS[pathname];
    if (target) {
      const url = req.nextUrl.clone();
      url.pathname = target;
      return NextResponse.rewrite(url, { request: { headers: tenantHeaders(req, host) } });
    }
  }

  // /landing itself is internal. It is reachable directly only in local
  // development and on a deployment with no platform domain yet (the
  // workers.dev address), where there is no bare domain to show it on.
  if (pathname === LANDING_ROOT || pathname.startsWith(`${LANDING_ROOT}/`)) {
    if (host.kind === 'platform' || (platformDomain() && host.kind !== 'local')) {
      return notFoundHere(req);
    }
  }

  /* ----------------------------- admin guard ---------------------------- */

  const isAuthEndpoint =
    pathname === '/api/admin/login' ||
    pathname === '/api/admin/logout' ||
    // A one-time link is how someone with no password yet gets one.
    pathname === '/api/admin/set-password' ||
    // The platform console's one-minute ticket: it carries its own proof.
    pathname === '/api/admin/handoff';
  const isLoginPage = pathname === '/admin/login';
  const isSetPasswordPage = pathname === '/admin/set-password';

  if (
    (isAdminApi && !isAuthEndpoint) ||
    (isAdminPage && !isLoginPage && !isSetPasswordPage)
  ) {
    const session = await verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);

    // A session for a different restaurant than this hostname names is not
    // this hostname's session. Without this check, signing in at one tenant's
    // admin host would carry over to another's.
    const wrongTenant =
      session &&
      host.kind === 'tenant' &&
      host.surface === 'admin' &&
      session.restaurantSlug !== host.slug;

    if (!session || wrongTenant) {
      if (isAdminApi) {
        return NextResponse.json(
          {
            error: 'unauthorized',
            message: wrongTenant
              ? 'That session belongs to a different restaurant. Log in again here.'
              : 'Your session expired. Log in again.',
          },
          { status: 401 },
        );
      }
      const url = req.nextUrl.clone();
      url.pathname = '/admin/login';
      url.search = pathname === '/admin' ? '' : `?next=${encodeURIComponent(pathname)}`;
      const res = NextResponse.redirect(url);
      if (wrongTenant) res.cookies.delete(ADMIN_COOKIE);
      return res;
    }
  }

  // An already-logged-in owner hitting /admin/login goes straight in - unless
  // their session is for another restaurant than this host.
  if (isLoginPage) {
    const session = await verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
    const matches =
      session &&
      (host.kind !== 'tenant' ||
        host.surface !== 'admin' ||
        session.restaurantSlug === host.slug);
    if (session && matches) return redirectTo(req, '/admin');
  }

  /* ---------------------------- public website --------------------------- */

  const headers = tenantHeaders(req, host);
  const isSiteHost = host.kind === 'tenant' && host.surface === 'site';

  // /site is an internal path, not a URL anyone should reach. Refusing it
  // everywhere - the site hostname included - keeps one page on exactly one
  // address, which is what a crawler and a canonical tag both need.
  if (pathname === SITE_ROOT || pathname.startsWith(`${SITE_ROOT}/`)) {
    if (host.kind !== 'local' && (host.kind !== 'foreign' || platformDomain())) {
      return notFoundHere(req);
    }
    // In a single-restaurant installation /site is a public route. The
    // server layout checks the configured origin and any domain assignment.
    return NextResponse.next({ request: { headers } });
  }

  /* --------------------------- QR table capture -------------------------- */

  const table = searchParams.get('table');

  let response: NextResponse;
  if (table && !isAdminPage && !isApi) {
    const url = req.nextUrl.clone();
    url.searchParams.delete('table');
    response = NextResponse.redirect(url);
    response.cookies.set(TABLE_COOKIE, table.slice(0, 64), plainCookieOptions);
  } else if (isSiteHost && !isApi && !isAdminPage && !isAlwaysAllowed(pathname)) {
    // A rewrite rather than a redirect: the visitor keeps the clean address
    // their own domain gave them, and the rewritten path never shows up.
    const url = req.nextUrl.clone();
    url.pathname = pathname === '/' ? SITE_ROOT : `${SITE_ROOT}${pathname}`;
    response = NextResponse.rewrite(url, { request: { headers } });
  } else {
    response = NextResponse.next({ request: { headers } });
  }

  /* ----------------------------- device id ------------------------------ */

  if (!req.cookies.get(DEVICE_COOKIE)) {
    response.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), {
      ...plainCookieOptions,
      maxAge: 365 * 24 * 60 * 60,
    });
  }

  return response;
}

/* -------------------------------- helpers -------------------------------- */

/**
 * Build the forwarded headers.
 *
 * Every tenant header is deleted first, whatever the request carried. A client
 * that sends `x-tenant-slug` gets it thrown away; only what middleware worked
 * out from the hostname survives.
 */
function tenantHeaders(
  req: NextRequest,
  host: ReturnType<typeof readHost>,
): Headers {
  const headers = new Headers(req.headers);
  for (const h of TENANT_HEADERS) headers.delete(h);

  headers.set(HOST_ROLE_HEADER, host.kind);

  if (host.kind === 'tenant') {
    headers.set(TENANT_SLUG_HEADER, host.slug);
    headers.set(SURFACE_HEADER, host.surface);
  } else if (host.kind === 'portal') {
    headers.set(SURFACE_HEADER, 'admin');
  } else if (host.kind === 'foreign') {
    // Might be a connected custom domain. The page layer resolves it, because
    // that needs the database.
    headers.set(TENANT_ID_HEADER, '');
  }

  return headers;
}

function redirectTo(req: NextRequest, pathname: string) {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  return NextResponse.redirect(url);
}

/**
 * The dashboard asked for on a menu hostname, or the other way round.
 *
 * A rewrite to a page that says so, with a real 404 status - not a redirect to
 * the other host, which would leak which restaurants exist on the platform and
 * would carry a `next=` path across origins.
 */
function notFoundHere(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = '/wrong-address';
  url.search = '';
  return NextResponse.rewrite(url, { status: 404 });
}

/** Where the landing page's pages live, and the public paths that reach them. */
const LANDING_ROOT = '/landing';
const LANDING_PATHS: Record<string, string> = {
  '/': LANDING_ROOT,
  '/signup': `${LANDING_ROOT}/signup`,
};

/** Where the public website's pages actually live. */
const SITE_ROOT = '/site';

/** Paths that must work on any hostname. */
const ALWAYS = new Set([
  '/wrong-address',
  '/icon.svg',
  '/robots.txt',
  '/sitemap.xml',
  '/manifest.webmanifest',
]);

const isAlwaysAllowed = (pathname: string) => ALWAYS.has(pathname);

export const config = {
  matcher: [
    /*
     * Everything except Next internals and static files. The QR handler needs
     * to see page requests, and the guard needs to see /admin and /api/admin.
     */
    '/((?!_next/static|_next/image|favicon.ico|icons/|website-previews/).*)',
  ],
};
