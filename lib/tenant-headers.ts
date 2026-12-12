/**
 * How the middleware tells the rest of the app which restaurant a request is
 * for, and why nothing downstream trusts the client.
 *
 * Middleware resolves the hostname once and forwards the answer on internal
 * request headers. Server components read them with `headers()`, so no page
 * repeats the lookup.
 *
 * The danger is obvious once named: a header is just a header, and a browser
 * can send `x-tenant-slug: someone-else`. So middleware STRIPS these from
 * every incoming request before setting its own. That stripping is the whole
 * security property - without it, host-based tenancy would be bypassable by
 * typing a header, which is worse than the environment variable it replaced.
 */
export const TENANT_SLUG_HEADER = 'x-tenant-slug';
export const TENANT_ID_HEADER = 'x-tenant-id';
export const SURFACE_HEADER = 'x-tenant-surface';
export const HOST_ROLE_HEADER = 'x-host-role';

/** Every header middleware owns. Removed from incoming requests, then set. */
export const TENANT_HEADERS = [
  TENANT_SLUG_HEADER,
  TENANT_ID_HEADER,
  SURFACE_HEADER,
  HOST_ROLE_HEADER,
] as const;
