/**
 * Numbers for the dashboard overview, in a single round trip.
 *
 * This was seven separate queries. Against a database on the same machine that
 * is free; against a Neon project on another continent it was seven network
 * round trips, about two seconds, and — worse — seven WebSocket connections
 * opened at once, which a suspended Neon compute would sometimes fail outright
 * when the owner opened the dashboard after a quiet hour.
 *
 * Postgres is happy to compute all of it in one statement: each figure is an
 * independent scalar subquery, and the two lists come back as JSON so they
 * survive the trip in one row.
 */
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { appTimeZone } from '@/lib/time';

export type DashboardStats = {
  today: { orders: number; revenue: number; guests: number };
  open: { new: number; preparing: number; ready: number };
  customers: { total: number; returning: number; birthdaysThisMonth: number };
  offers: { redemptionsThisMonth: number; discountGiven: number };
  last7Days: { date: string; orders: number; revenue: number }[];
  topItems: { name: string; quantity: number }[];
};

/** Shape of the single row the query below returns. */
type StatsRow = {
  today_orders: number;
  today_revenue: number;
  today_guests: number;
  open_new: number;
  open_preparing: number;
  open_ready: number;
  cust_total: number;
  cust_returning: number;
  cust_birthdays: number;
  offer_redemptions: number;
  discount_given: number;
  last_7_days: DashboardStats['last7Days'] | null;
  top_items: DashboardStats['topItems'] | null;
};

export async function getDashboardStats(
  restaurantId: string,
): Promise<DashboardStats> {
  // `today` and `this month` are the restaurant's local day and month
  // (APP_TIMEZONE). Postgres on Neon runs in UTC, so a bare date_trunc('day',
  // now()) started "today" at 05:30 in India.
  const tz = appTimeZone();
  const result = await db.execute(sql`
    WITH live AS (
      SELECT * FROM orders
      WHERE restaurant_id = ${restaurantId} AND status <> 'cancelled'
    )
    SELECT
      (SELECT count(*)::int FROM live
        WHERE created_at >= date_trunc('day', now(), ${tz}))                AS today_orders,
      (SELECT COALESCE(sum(total), 0)::float8 FROM live
        WHERE created_at >= date_trunc('day', now(), ${tz}))                AS today_revenue,
      (SELECT count(DISTINCT customer_id)::int FROM live
        WHERE created_at >= date_trunc('day', now(), ${tz}))                AS today_guests,

      (SELECT count(*)::int FROM live WHERE status = 'new')          AS open_new,
      (SELECT count(*)::int FROM live WHERE status = 'preparing')    AS open_preparing,
      (SELECT count(*)::int FROM live WHERE status = 'ready')        AS open_ready,

      (SELECT count(*)::int FROM customers
        WHERE restaurant_id = ${restaurantId})                       AS cust_total,
      (SELECT count(*)::int FROM customers
        WHERE restaurant_id = ${restaurantId} AND visit_count > 1)   AS cust_returning,
      (SELECT count(*)::int FROM customers
        WHERE restaurant_id = ${restaurantId}
          AND EXTRACT(MONTH FROM dob) = EXTRACT(MONTH FROM now() AT TIME ZONE ${tz}))   AS cust_birthdays,

      (SELECT count(*)::int FROM offer_redemptions
        WHERE restaurant_id = ${restaurantId}
          AND created_at >= date_trunc('month', now(), ${tz}))              AS offer_redemptions,
      (SELECT COALESCE(sum(discount), 0)::float8 FROM live
        WHERE created_at >= date_trunc('month', now(), ${tz}))              AS discount_given,

      (SELECT json_agg(t ORDER BY t.day)
         FROM (
           SELECT d.day,
                  to_char(d.day AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS date,
                  count(o.id)::int             AS orders,
                  COALESCE(sum(o.total), 0) AS revenue
           FROM generate_series(
                  date_trunc('day', now(), ${tz}) - interval '6 days',
                  date_trunc('day', now(), ${tz}),
                  interval '1 day'
                ) AS d(day)
           LEFT JOIN live o ON date_trunc('day', o.created_at, ${tz}) = d.day
           GROUP BY d.day
         ) t)                                                        AS last_7_days,

      (SELECT json_agg(t)
         FROM (
           SELECT oi.name_snapshot AS name, SUM(oi.quantity)::int AS quantity
           FROM order_items oi
           JOIN live o ON o.id = oi.order_id
           WHERE o.created_at > now() - interval '30 days'
           GROUP BY oi.name_snapshot
           ORDER BY quantity DESC
           LIMIT 5
         ) t)                                                        AS top_items
  `);

  const row = ((result as unknown as { rows?: StatsRow[] }).rows ?? [])[0];
  if (!row) {
    // Only reachable if the statement returns nothing at all; an empty
    // restaurant still produces a row of zeroes.
    return empty();
  }

  return {
    today: {
      orders: row.today_orders,
      revenue: row.today_revenue,
      guests: row.today_guests,
    },
    open: {
      new: row.open_new,
      preparing: row.open_preparing,
      ready: row.open_ready,
    },
    customers: {
      total: row.cust_total,
      returning: row.cust_returning,
      birthdaysThisMonth: row.cust_birthdays,
    },
    offers: {
      redemptionsThisMonth: row.offer_redemptions,
      discountGiven: row.discount_given,
    },
    // json_agg returns null, not an empty array, when it aggregates no rows.
    last7Days: (row.last_7_days ?? []).map((d) => ({
      date: d.date,
      orders: d.orders,
      revenue: d.revenue,
    })),
    topItems: row.top_items ?? [],
  };
}

const empty = (): DashboardStats => ({
  today: { orders: 0, revenue: 0, guests: 0 },
  open: { new: 0, preparing: 0, ready: 0 },
  customers: { total: 0, returning: 0, birthdaysThisMonth: 0 },
  offers: { redemptionsThisMonth: 0, discountGiven: 0 },
  last7Days: [],
  topItems: [],
});
