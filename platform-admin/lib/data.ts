/** Everything the console reads, straight from the shared database. */
import { iso, one, query } from './db';
import { slugProblem } from './slug-rules';

const TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';

/* --------------------------------- stats --------------------------------- */

export type PlatformStats = {
  restaurants: { total: number; active: number; suspended: number; newWeek: number; newMonth: number };
  orders: { allTime: number; last30: number; value30: number };
  guests: { allTime: number; new30: number };
  signups: { open: number; week: number; converted30: number };
};

export async function getStats(): Promise<PlatformStats> {
  const r =
    (await one<Record<string, number | string>>(
      `SELECT
        (SELECT count(*)::int FROM restaurants)                                              AS r_total,
        (SELECT count(*)::int FROM restaurants WHERE is_active)                              AS r_active,
        (SELECT count(*)::int FROM restaurants WHERE created_at >= now() - interval '7 days') AS r_week,
        (SELECT count(*)::int FROM restaurants WHERE created_at >= date_trunc('month', now(), $1)) AS r_month,
        (SELECT count(*)::int FROM orders WHERE status <> 'cancelled')                       AS o_all,
        (SELECT count(*)::int FROM orders WHERE status <> 'cancelled'
           AND created_at >= now() - interval '30 days')                                     AS o_30,
        (SELECT COALESCE(sum(total), 0)::bigint FROM orders WHERE status <> 'cancelled'
           AND created_at >= now() - interval '30 days')                                     AS o_value_30,
        (SELECT count(*)::int FROM customers)                                                AS g_all,
        (SELECT count(*)::int FROM customers WHERE created_at >= now() - interval '30 days') AS g_30,
        (SELECT count(*)::int FROM signups WHERE status IN ('new', 'contacted'))             AS s_open,
        (SELECT count(*)::int FROM signups WHERE created_at >= now() - interval '7 days')    AS s_week,
        (SELECT count(*)::int FROM signups WHERE status = 'converted'
           AND updated_at >= now() - interval '30 days')                                     AS s_conv_30`,
      [TZ],
    )) ?? {};
  const n = (k: string) => Number(r[k] ?? 0);
  return {
    restaurants: {
      total: n('r_total'),
      active: n('r_active'),
      suspended: n('r_total') - n('r_active'),
      newWeek: n('r_week'),
      newMonth: n('r_month'),
    },
    orders: { allTime: n('o_all'), last30: n('o_30'), value30: n('o_value_30') },
    guests: { allTime: n('g_all'), new30: n('g_30') },
    signups: { open: n('s_open'), week: n('s_week'), converted30: n('s_conv_30') },
  };
}

/* ------------------------------ restaurants ------------------------------ */

export type RestaurantRow = {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  city: string | null;
  phone: string | null;
  ownerId: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  ownerNeverSignedIn: boolean;
  orders30: number;
  guests: number;
  lastActiveAt: string | null;
};

export async function listRestaurants(): Promise<RestaurantRow[]> {
  // The first owner stands for the restaurant: the person a set-password link goes to.
  const rows = await query<Record<string, unknown>>(`
    SELECT r.id, r.slug, r.name, r.is_active, r.created_at, r.address, r.phone,
           o.id AS owner_id, o.email AS owner_email, o.name AS owner_name,
           o.last_login_at AS owner_last_login,
           (SELECT count(*)::int FROM orders x
              WHERE x.restaurant_id = r.id AND x.status <> 'cancelled'
                AND x.created_at >= now() - interval '30 days') AS orders_30,
           (SELECT count(*)::int FROM customers c WHERE c.restaurant_id = r.id) AS guests,
           (SELECT max(x.created_at) FROM orders x WHERE x.restaurant_id = r.id) AS last_order_at
    FROM restaurants r
    LEFT JOIN LATERAL (
      SELECT u.id, u.email, u.name, u.last_login_at
      FROM memberships m JOIN users u ON u.id = m.user_id
      WHERE m.restaurant_id = r.id AND m.role = 'owner'
      ORDER BY m.created_at
      LIMIT 1
    ) o ON true
    ORDER BY r.created_at DESC`);

  return rows.map((r) => {
    const lastLogin = iso(r.owner_last_login);
    const lastOrder = iso(r.last_order_at);
    return {
      id: r.id as string,
      slug: r.slug as string,
      name: r.name as string,
      isActive: Boolean(r.is_active),
      createdAt: iso(r.created_at)!,
      city: (r.address as string) ?? null,
      phone: (r.phone as string) ?? null,
      ownerId: (r.owner_id as string) ?? null,
      ownerEmail: (r.owner_email as string) ?? null,
      ownerName: (r.owner_name as string) ?? null,
      ownerNeverSignedIn: Boolean(r.owner_id) && !lastLogin,
      orders30: Number(r.orders_30),
      guests: Number(r.guests),
      lastActiveAt: [lastOrder, lastLogin].filter(Boolean).sort().pop() ?? null,
    };
  });
}

/* -------------------------------- signups -------------------------------- */

export type SignupStatus = 'new' | 'contacted' | 'converted' | 'rejected';

export type SignupRow = {
  id: string;
  restaurantName: string;
  slug: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string | null;
  message: string | null;
  status: SignupStatus;
  restaurantId: string | null;
  createdAt: string;
};

export async function listSignups(): Promise<SignupRow[]> {
  const rows = await query<Record<string, unknown>>(
    `SELECT id, restaurant_name, slug, owner_name, email, phone, city, message, status, restaurant_id, created_at
     FROM signups ORDER BY created_at DESC LIMIT 500`,
  );
  return rows.map((r) => ({
    id: r.id as string,
    restaurantName: r.restaurant_name as string,
    slug: r.slug as string,
    ownerName: r.owner_name as string,
    email: r.email as string,
    phone: r.phone as string,
    city: (r.city as string) ?? null,
    message: (r.message as string) ?? null,
    status: r.status as SignupStatus,
    restaurantId: (r.restaurant_id as string) ?? null,
    createdAt: iso(r.created_at)!,
  }));
}

export async function setSignupStatus(id: string, status: SignupStatus): Promise<boolean> {
  const rows = await query('UPDATE signups SET status = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, status]);
  return rows.length > 0;
}

/* ------------------------------- activity -------------------------------- */

export type AuditEntry = {
  id: string;
  action: string;
  actorEmail: string | null;
  restaurantName: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
};

export async function recentAudit(limit = 50): Promise<AuditEntry[]> {
  const rows = await query<Record<string, unknown>>(
    `SELECT a.id, a.action, a.actor_email, r.name AS restaurant_name, a.detail, a.created_at
     FROM audit_log a LEFT JOIN restaurants r ON r.id = a.restaurant_id
     ORDER BY a.created_at DESC LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.id as string,
    action: r.action as string,
    actorEmail: (r.actor_email as string) ?? null,
    restaurantName: (r.restaurant_name as string) ?? null,
    detail: (r.detail as Record<string, unknown>) ?? null,
    createdAt: iso(r.created_at)!,
  }));
}

/** Actions taken here that do not go through the restaurant app. */
export async function audit(actor: { id: string; email: string }, action: string, detail?: Record<string, unknown>) {
  await query('INSERT INTO audit_log (actor_id, actor_email, action, detail) VALUES ($1, $2, $3, $4)', [
    actor.id,
    actor.email,
    action,
    detail ? JSON.stringify(detail) : null,
  ]);
}

/* ------------------------------ address check ---------------------------- */

export async function checkSlug(raw: string): Promise<{ available: boolean; slug: string; reason?: string }> {
  const slug = raw.trim().toLowerCase();
  const problem = slugProblem(slug);
  if (problem) return { available: false, slug, reason: problem };
  const taken = await one('SELECT 1 FROM restaurants WHERE slug = $1', [slug]);
  return taken ? { available: false, slug, reason: 'That address is taken. Try another.' } : { available: true, slug };
}

/* ------------------------------- rate limit ------------------------------ */

/** The restaurant app's fixed-window limiter, on the same table. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const row = await one<{ count: number; retry_after: number }>(
    `INSERT INTO rate_limits (key, count, window_start) VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN now() ELSE rate_limits.window_start END
     RETURNING count, GREATEST(0, $2 - EXTRACT(EPOCH FROM (now() - window_start)))::int AS retry_after`,
    [key, windowSeconds],
  );
  return { ok: Number(row?.count ?? 1) <= limit, retryAfterSeconds: Number(row?.retry_after ?? windowSeconds) };
}
