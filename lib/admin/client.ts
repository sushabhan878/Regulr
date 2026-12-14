'use client';

/** Thin typed wrapper over the admin API, with one place for error shapes. */
export type ApiFailure = {
  error: string;
  message: string;
  fields?: Record<string, string>;
};

export class ApiError extends Error {
  fields?: Record<string, string>;
  status: number;
  constructor(status: number, body: ApiFailure) {
    super(body.message || 'Request failed');
    this.status = status;
    this.fields = body.fields;
  }
}

async function request<T>(
  path: string,
  init?: Omit<RequestInit, 'body'> & { body?: unknown },
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });

  if (res.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const body = (payload ?? {
      error: 'unknown',
      message: `Request failed (${res.status})`,
    }) as ApiFailure;
    // The session cookie expired: bounce to login rather than show a 401.
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = `/admin/login?next=${encodeURIComponent(
        window.location.pathname,
      )}`;
    }
    throw new ApiError(res.status, body);
  }

  return payload as T;
}

/**
 * Last-seen rows per list URL, kept for the life of the page.
 *
 * Against a database in another region a list costs most of a second, and
 * paying it again every time someone returns to a screen is what makes a
 * dashboard feel slow. A caller that passes `onStale` is handed the previous
 * rows at once and the fresh ones when they land, so moving between screens
 * shows content immediately and corrects itself a moment later.
 */
const listCache = new Map<string, unknown[]>();

/**
 * Reads already on the wire, per URL, so two callers asking for the same thing
 * share one request. A read started by `warmScreen` is also kept for a few
 * seconds after it lands, for the screen it was started for to pick up.
 */
type Shared = { promise: Promise<unknown>; warm: boolean; settledAt?: number };
const shared = new Map<string, Shared>();
const WARM_KEEP_MS = 5000;

function readOnce<T>(url: string, warm = false): Promise<T> {
  const hit = shared.get(url);
  if (hit) {
    if (hit.settledAt === undefined) {
      // Someone has now claimed it: it need not be kept once it lands.
      hit.warm = false;
      return hit.promise as Promise<T>;
    }
    // A finished warm-up serves the one screen it was started for.
    shared.delete(url);
    if (Date.now() - hit.settledAt < WARM_KEEP_MS) return hit.promise as Promise<T>;
  }
  const entry: Shared = { promise: request<T>(url), warm };
  shared.set(url, entry);
  const done = () => {
    if (shared.get(url) !== entry) return;
    if (entry.warm) entry.settledAt = Date.now();
    else shared.delete(url);
  };
  entry.promise.then(done, () => {
    if (shared.get(url) === entry) shared.delete(url);
  });
  return entry.promise as Promise<T>;
}

const listUrl = (resource: string, params?: Record<string, string | undefined>) => {
  const qs = new URLSearchParams(
    Object.entries(params ?? {}).filter(([, v]) => !!v) as [string, string][],
  ).toString();
  return `/api/admin/${resource}${qs ? `?${qs}` : ''}`;
};

/** Any write to a resource makes every cached list of it untrustworthy. */
function dropCached(resource: string) {
  const prefix = `/api/admin/${resource}`;
  for (const key of listCache.keys()) {
    if (key.startsWith(prefix)) listCache.delete(key);
  }
  for (const key of shared.keys()) {
    if (key.startsWith(prefix)) shared.delete(key);
  }
}

function fetchList<T>(url: string, warm = false): Promise<T[]> {
  return readOnce<{ data: T[] }>(url, warm).then((r) => {
    listCache.set(url, r.data);
    return r.data;
  });
}

export const api = {
  list: <T>(
    resource: string,
    params?: Record<string, string | undefined>,
    onStale?: (rows: T[]) => void,
  ) => {
    const url = listUrl(resource, params);

    const stale = listCache.get(url) as T[] | undefined;
    if (stale && onStale) onStale(stale);

    return fetchList<T>(url);
  },

  /** True when this exact list can be shown without waiting for the network. */
  hasCached: (resource: string, params?: Record<string, string | undefined>) =>
    listCache.has(listUrl(resource, params)),
  create: <T>(resource: string, body: unknown) =>
    request<{ data: T }>(`/api/admin/${resource}`, {
      method: 'POST',
      body,
    }).then((r) => {
      dropCached(resource);
      return r.data;
    }),
  update: <T>(resource: string, id: string, body: unknown) =>
    request<{ data: T }>(`/api/admin/${resource}/${id}`, {
      method: 'PUT',
      body,
    }).then((r) => {
      dropCached(resource);
      return r.data;
    }),
  remove: (resource: string, id: string) =>
    request<{ data: unknown }>(`/api/admin/${resource}/${id}`, {
      method: 'DELETE',
    }).then((r) => {
      dropCached(resource);
      return r;
    }),
  put: <T>(path: string, body: unknown) =>
    request<T>(`/api/admin/${path}`, { method: 'PUT', body }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(`/api/admin/${path}`, { method: 'POST', body }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(`/api/admin/${path}`, { method: 'PATCH', body }),
  del: <T>(path: string) =>
    request<T>(`/api/admin/${path}`, { method: 'DELETE' }),
  get: <T>(path: string) => readOnce<T>(`/api/admin/${path}`),
};

/**
 * What each dashboard screen reads first, in the same shape its component asks
 * for it. Keep these in step with the components: a mismatch only means the
 * warm-up is wasted, never that a screen shows the wrong thing.
 */
const SCREEN_READS: Record<string, { list?: [string, Record<string, string>?][]; get?: string[] }> = {
  '/admin/menu': { list: [['categories']] },
  '/admin/offers': { list: [['offers']] },
  '/admin/orders': { list: [['orders', { status: 'open', limit: '120' }]] },
  '/admin/customers': { list: [['customers']] },
  '/admin/tables': { list: [['tables']] },
  '/admin/profile': { get: ['account', 'domains'] },
};

/**
 * Start a screen's first reads the moment its tab is clicked.
 *
 * The screen's own component only mounts once the server has rendered the page
 * and React has finished showing the section's skeleton, and only then would
 * it start fetching. Starting here instead overlaps the two waits; the
 * component picks up the request already on the wire (or just landed) rather
 * than sending its own.
 */
export function warmScreen(href: string) {
  const reads = SCREEN_READS[href];
  if (!reads) return;
  const ignore = () => {};
  for (const [resource, params] of reads.list ?? []) {
    const rows = fetchList<{ id: string }>(listUrl(resource, params), true);
    // The menu screen opens on its first category, whose dishes it asks for
    // as soon as the categories arrive: start that too.
    if (resource === 'categories') {
      rows
        .then((cats) => {
          if (cats[0]) void fetchList(listUrl('items', { categoryId: cats[0].id }), true).catch(ignore);
        })
        .catch(ignore);
    } else {
      rows.catch(ignore);
    }
  }
  for (const path of reads.get ?? []) readOnce(`/api/admin/${path}`, true).catch(ignore);
}
