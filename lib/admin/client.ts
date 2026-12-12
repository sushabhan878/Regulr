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

/** Any write to a resource makes every cached list of it untrustworthy. */
function dropCached(resource: string) {
  const prefix = `/api/admin/${resource}`;
  for (const key of listCache.keys()) {
    if (key.startsWith(prefix)) listCache.delete(key);
  }
}

export const api = {
  list: <T>(
    resource: string,
    params?: Record<string, string | undefined>,
    onStale?: (rows: T[]) => void,
  ) => {
    const qs = new URLSearchParams(
      Object.entries(params ?? {}).filter(([, v]) => !!v) as [string, string][],
    ).toString();
    const url = `/api/admin/${resource}${qs ? `?${qs}` : ''}`;

    const stale = listCache.get(url) as T[] | undefined;
    if (stale && onStale) onStale(stale);

    return request<{ data: T[] }>(url).then((r) => {
      listCache.set(url, r.data);
      return r.data;
    });
  },

  /** True when this exact list can be shown without waiting for the network. */
  hasCached: (resource: string, params?: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(
      Object.entries(params ?? {}).filter(([, v]) => !!v) as [string, string][],
    ).toString();
    return listCache.has(`/api/admin/${resource}${qs ? `?${qs}` : ''}`);
  },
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
  get: <T>(path: string) => request<T>(`/api/admin/${path}`),
};
