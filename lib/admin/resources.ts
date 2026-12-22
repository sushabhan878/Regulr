/**
 * One place that defines every admin CRUD resource: its list query, its write
 * schema and the cache tags to invalidate. `/api/admin/[resource]` and
 * `/api/admin/[resource]/[id]` dispatch through this map, so adding a resource
 * means adding an entry here, not a new pair of route files.
 */
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';
import type { ZodSchema } from 'zod';
import { db } from '@/db';
import {
  categories,
  customers,
  diningTables,
  menuItems,
  offerRedemptions,
  offers,
  orderItems,
  orders,
  billThreads,
  otpRequests,
} from '@/db/schema';
import { TAGS, type CacheTag } from '@/lib/cache';
import { toMinor } from '@/lib/money';
import {
  categorySchema,
  menuItemSchema,
  offerSchema,
  orderStatusSchema,
  tableSchema,
} from '@/lib/validation';
import { getOrderDetail, listOrders, updateOrderStatus } from '@/lib/data/orders';
import { randomToken } from './tokens';

export type ResourceDef = {
  list: (restaurantId: string, params: URLSearchParams) => Promise<unknown>;
  getOne?: (restaurantId: string, id: string) => Promise<unknown>;
  create?: {
    schema: ZodSchema<unknown>;
    run: (restaurantId: string, body: never) => Promise<unknown>;
  };
  update?: {
    schema: ZodSchema<unknown>;
    run: (restaurantId: string, id: string, body: never) => Promise<unknown>;
  };
  remove?: (restaurantId: string, id: string) => Promise<unknown>;
  tags: CacheTag[];
  /**
   * May a `staff` account write this?
   *
   * Working the order board is the whole point of a staff login, so orders say
   * yes. Everything else - the menu, offers, prices, tables - is an owner or
   * manager decision, and staff get read-only access to it.
   */
  staffCanWrite?: boolean;
};

const touch = () => ({ updatedAt: new Date() });

export class CustomerHasOpenOrders extends Error {}

/* ------------------------------- categories ------------------------------ */

const categoriesResource: ResourceDef = {
  tags: [TAGS.menu],
  list: (restaurantId) =>
    db
      .select({
        id: categories.id,
        name: categories.name,
        sortOrder: categories.sortOrder,
        isActive: categories.isActive,
        // A LEFT JOIN, not a correlated subquery: drizzle renders an
        // interpolated column unqualified, so inside a subquery `"id"` binds to
        // the inner table and the count silently comes back 0 for every row.
        itemCount: sql<number>`count(${menuItems.id})::int`,
      })
      .from(categories)
      .leftJoin(menuItems, eq(menuItems.categoryId, categories.id))
      .where(eq(categories.restaurantId, restaurantId))
      .groupBy(categories.id)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
  create: {
    schema: categorySchema,
    run: async (restaurantId, body: typeof categorySchema._output) => {
      const [row] = await db
        .insert(categories)
        .values({ ...body, restaurantId })
        .returning();
      return row;
    },
  },
  update: {
    schema: categorySchema,
    run: async (restaurantId, id, body: typeof categorySchema._output) => {
      const [row] = await db
        .update(categories)
        .set({ ...body, ...touch() })
        .where(and(eq(categories.restaurantId, restaurantId), eq(categories.id, id)))
        .returning();
      return row ?? null;
    },
  },
  remove: async (restaurantId, id) => {
    const [row] = await db
      .delete(categories)
      .where(and(eq(categories.restaurantId, restaurantId), eq(categories.id, id)))
      .returning();
    return row ?? null;
  },
};

/* --------------------------------- items --------------------------------- */

/** The form speaks rupees; the database speaks paise. */
const itemToRow = (body: typeof menuItemSchema._output) => ({
  categoryId: body.categoryId,
  name: body.name,
  description: body.description || null,
  price: toMinor(body.price),
  imageUrl: body.imageUrl || null,
  isVeg: body.isVeg,
  tags: body.tags,
  isAvailable: body.isAvailable,
  sortOrder: body.sortOrder,
});

const itemsResource: ResourceDef = {
  tags: [TAGS.menu],
  list: (restaurantId, params) => {
    const categoryId = params.get('categoryId');
    const q = params.get('q');
    const conditions = [eq(menuItems.restaurantId, restaurantId)];
    if (categoryId) conditions.push(eq(menuItems.categoryId, categoryId));
    if (q) conditions.push(ilike(menuItems.name, `%${q}%`));
    return db
      .select()
      .from(menuItems)
      .where(and(...conditions))
      .orderBy(asc(menuItems.sortOrder), asc(menuItems.name));
  },
  create: {
    schema: menuItemSchema,
    run: async (restaurantId, body: typeof menuItemSchema._output) => {
      const [row] = await db
        .insert(menuItems)
        .values({ ...itemToRow(body), restaurantId })
        .returning();
      return row;
    },
  },
  update: {
    schema: menuItemSchema,
    run: async (restaurantId, id, body: typeof menuItemSchema._output) => {
      const [row] = await db
        .update(menuItems)
        .set({ ...itemToRow(body), ...touch() })
        .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.id, id)))
        .returning();
      return row ?? null;
    },
  },
  remove: async (restaurantId, id) => {
    const [row] = await db
      .delete(menuItems)
      .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.id, id)))
      .returning();
    return row ?? null;
  },
};

/* --------------------------------- offers -------------------------------- */

/**
 * An end date means "through that day", not "at the first instant of it".
 *
 * The form sends a bare `YYYY-MM-DD` from a date input, and `new Date()` reads
 * that as midnight UTC. Eligibility then refuses the offer once the clock is
 * past it, so an owner in India who set an offer to end on the 7th watched it
 * stop working at 5.30 that morning - the whole of lunch and dinner on its
 * last advertised day, gone. Pushing it to the last instant of the date means
 * the offer covers every hour the restaurant is actually open, whatever the
 * local offset. A full timestamp, if one is ever sent, is left alone.
 *
 * `startsAt` stays as-is: midnight UTC is a few hours INTO the opening day,
 * which no restaurant is trading through, so it costs nobody anything.
 */
const endOfDay = (value: string): Date =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value);

const offerToRow = (body: typeof offerSchema._output) => ({
  title: body.title,
  description: body.description || null,
  type: body.type,
  // percent stays a percentage; flat is money and becomes minor units.
  value: body.type === 'flat' ? toMinor(body.value) : Math.round(body.value),
  freeItemId: body.freeItemId || null,
  code: body.code ? body.code.toUpperCase() : null,
  minOrder: toMinor(body.minOrder),
  audience: body.audience,
  startsAt: body.startsAt ? new Date(body.startsAt) : null,
  endsAt: body.endsAt ? endOfDay(body.endsAt) : null,
  usageLimit: body.usageLimit,
  perCustomerLimit: body.perCustomerLimit,
  isActive: body.isActive,
  bannerUrl: body.bannerUrl || null,
  isPrize: body.isPrize,
});

const offersResource: ResourceDef = {
  tags: [TAGS.offers],
  list: (restaurantId) =>
    db
      .select({
        id: offers.id,
        title: offers.title,
        description: offers.description,
        type: offers.type,
        value: offers.value,
        freeItemId: offers.freeItemId,
        code: offers.code,
        minOrder: offers.minOrder,
        audience: offers.audience,
        startsAt: offers.startsAt,
        endsAt: offers.endsAt,
        usageLimit: offers.usageLimit,
        perCustomerLimit: offers.perCustomerLimit,
        usedCount: offers.usedCount,
        isActive: offers.isActive,
        bannerUrl: offers.bannerUrl,
        isPrize: offers.isPrize,
        redemptions: sql<number>`(
          SELECT count(*)::int FROM offer_redemptions r WHERE r.offer_id = ${offers.id}
        )`,
      })
      .from(offers)
      .where(eq(offers.restaurantId, restaurantId))
      .orderBy(desc(offers.isActive), asc(offers.isPrize), desc(offers.createdAt)),
  create: {
    schema: offerSchema,
    run: async (restaurantId, body: typeof offerSchema._output) => {
      const [row] = await db
        .insert(offers)
        .values({ ...offerToRow(body), restaurantId })
        .returning();
      return row;
    },
  },
  update: {
    schema: offerSchema,
    run: async (restaurantId, id, body: typeof offerSchema._output) => {
      const [row] = await db
        .update(offers)
        .set({ ...offerToRow(body), ...touch() })
        .where(and(eq(offers.restaurantId, restaurantId), eq(offers.id, id)))
        .returning();
      return row ?? null;
    },
  },
  remove: async (restaurantId, id) => {
    await db
      .delete(offerRedemptions)
      .where(
        and(
          eq(offerRedemptions.restaurantId, restaurantId),
          eq(offerRedemptions.offerId, id),
        ),
      );
    const [row] = await db
      .delete(offers)
      .where(and(eq(offers.restaurantId, restaurantId), eq(offers.id, id)))
      .returning();
    return row ?? null;
  },
};

/* --------------------------------- tables -------------------------------- */

const tablesResource: ResourceDef = {
  tags: [TAGS.tables],
  list: (restaurantId) =>
    db
      .select({
        id: diningTables.id,
        number: diningTables.number,
        label: diningTables.label,
        qrToken: diningTables.qrToken,
        isActive: diningTables.isActive,
        orderCount: sql<number>`(
          SELECT count(*)::int FROM orders o WHERE o.table_id = ${diningTables.id}
        )`,
      })
      .from(diningTables)
      .where(eq(diningTables.restaurantId, restaurantId))
      .orderBy(asc(diningTables.number)),
  create: {
    schema: tableSchema,
    run: async (restaurantId, body: typeof tableSchema._output) => {
      const [row] = await db
        .insert(diningTables)
        .values({
          restaurantId,
          number: body.number,
          label: body.label || `Table ${body.number}`,
          isActive: body.isActive,
          qrToken: randomToken(),
        })
        .returning();
      return row;
    },
  },
  update: {
    schema: tableSchema,
    run: async (restaurantId, id, body: typeof tableSchema._output) => {
      const [row] = await db
        .update(diningTables)
        .set({
          number: body.number,
          label: body.label || `Table ${body.number}`,
          isActive: body.isActive,
          ...touch(),
        })
        .where(
          and(eq(diningTables.restaurantId, restaurantId), eq(diningTables.id, id)),
        )
        .returning();
      return row ?? null;
    },
  },
  remove: async (restaurantId, id) => {
    const [row] = await db
      .delete(diningTables)
      .where(and(eq(diningTables.restaurantId, restaurantId), eq(diningTables.id, id)))
      .returning();
    return row ?? null;
  },
};

/* -------------------------------- customers ------------------------------ */

const customersResource: ResourceDef = {
  tags: [],
  list: (restaurantId, params) => {
    const q = params.get('q')?.trim();
    const birthdayMonth = params.get('birthdayMonth');
    const conditions = [eq(customers.restaurantId, restaurantId)];
    if (q) {
      conditions.push(
        or(
          ilike(customers.name, `%${q}%`),
          ilike(customers.mobile, `%${q}%`),
          ilike(customers.email, `%${q}%`),
        )!,
      );
    }
    if (birthdayMonth) {
      conditions.push(
        sql`EXTRACT(MONTH FROM ${customers.dob}) = ${Number(birthdayMonth)}`,
      );
    }
    return db
      .select()
      .from(customers)
      .where(and(...conditions))
      .orderBy(desc(customers.lastVisitAt), desc(customers.createdAt))
      .limit(500);
  },
  remove: (restaurantId, id) => db.transaction(async (tx) => {
    const belongsToCustomer = and(eq(customers.restaurantId, restaurantId), eq(customers.id, id));
    const [customer] = await tx.select({ mobile: customers.mobile }).from(customers).where(belongsToCustomer).for('update');
    if (!customer) return null;

    const belongsToOrder = and(eq(orders.restaurantId, restaurantId), eq(orders.customerId, id));
    const [openOrder] = await tx.select({ id: orders.id }).from(orders).where(and(
      belongsToOrder, inArray(orders.status, ['new', 'preparing', 'ready']),
    )).limit(1);
    if (openOrder) throw new CustomerHasOpenOrders();

    const customerOrders = tx.select({ id: orders.id }).from(orders).where(belongsToOrder);
    await tx.update(orderItems).set({ note: null }).where(and(
      eq(orderItems.restaurantId, restaurantId), inArray(orderItems.orderId, customerOrders),
    ));
    await tx.delete(billThreads).where(inArray(billThreads.orderId, customerOrders));
    await tx.update(orders).set({ note: null, checkoutKey: null, checkoutFingerprint: null }).where(belongsToOrder);
    await tx.delete(otpRequests).where(and(eq(otpRequests.restaurantId, restaurantId), eq(otpRequests.mobile, customer.mobile)));
    const [removed] = await tx.delete(customers).where(belongsToCustomer).returning({ id: customers.id });
    return removed;
  }),
};

/* --------------------------------- orders -------------------------------- */

const ordersResource: ResourceDef = {
  tags: [],
  staffCanWrite: true,
  list: (restaurantId, params) => {
    const status = params.get('status');
    return listOrders(restaurantId, {
      status: (status as never) || undefined,
      tableId: params.get('tableId') || undefined,
      limit: Number(params.get('limit') ?? 100),
    });
  },
  getOne: (restaurantId, id) => getOrderDetail(restaurantId, id),
  update: {
    schema: orderStatusSchema,
    run: (restaurantId, id, body: typeof orderStatusSchema._output) =>
      updateOrderStatus(restaurantId, id, body.status),
  },
};

/* --------------------------------- registry ------------------------------ */

export const RESOURCES: Record<string, ResourceDef> = {
  categories: categoriesResource,
  items: itemsResource,
  offers: offersResource,
  tables: tablesResource,
  customers: customersResource,
  orders: ordersResource,
};

export function invalidate(tags: CacheTag[]) {
  for (const tag of tags) revalidateTag(tag);
}
