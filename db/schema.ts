/**
 * Database schema - Postgres (Neon serverless).
 *
 * Conventions
 * -----------
 * - Every row has `id` (uuid), `createdAt`, `updatedAt`.
 * - Every tenant-owned row carries `restaurantId`, so turning this into a
 *   true multi-tenant SaaS is a routing change, not a migration.
 * - MONEY IS STORED AS AN INTEGER IN THE CURRENCY'S SMALLEST UNIT (paise /
 *   cents). Never floats. Use lib/money.ts to convert and format.
 */
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import type { SiteDoc } from '../lib/site/doc';

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const themeEnum = pgEnum('theme', [
  'classic_warm',
  'modern_dark',
  'minimal_fresh',
]);

/**
 * Which site a hostname serves.
 *
 *   menu   the ordering app a guest reaches from the QR code
 *   admin  the dashboard
 *   site   the restaurant's public website - the brochure page people find
 *          before they ever sit down, which funnels them to `menu`
 *
 * One enum, three surfaces, and the custom-domain machinery works for all of
 * them without another line: an owner connecting `theirplace.com` as `site`
 * goes through the same verification as `menu.theirplace.com`.
 */
export const surfaceEnum = pgEnum('surface', ['menu', 'admin', 'site']);

/**
 * What the restaurant has for a website.
 *
 *   none      nothing yet; the site surface answers 404
 *   external  they already have a site somewhere; we link out to it
 *   hosted    we serve one of the built-in templates for them
 */
export const websiteModeEnum = pgEnum('website_mode', [
  'none',
  'external',
  'hosted',
]);

/** What a signed-in person may do inside one restaurant. */
export const memberRoleEnum = pgEnum('member_role', [
  'owner',
  'manager',
  'staff',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'new',
  'preparing',
  'ready',
  'served',
  'cancelled',
]);

export const offerTypeEnum = pgEnum('offer_type', [
  'percent',
  'flat',
  'free_item',
]);

export const offerAudienceEnum = pgEnum('offer_audience', [
  'all',
  'new',
  'returning',
  'birthday',
  'win_back',
]);

/* -------------------------------------------------------------------------- */
/* Shared column helpers                                                      */
/* -------------------------------------------------------------------------- */

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
};

/* -------------------------------------------------------------------------- */
/* restaurants                                                                */
/* -------------------------------------------------------------------------- */

export type OpeningHours = Record<
  'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun',
  { open: string; close: string; closed: boolean }
>;

/**
 * The copy an owner can change on a hosted website template.
 *
 * Every field is optional and every one has a fallback derived from the
 * profile the restaurant already filled in (see lib/site/view.ts), so a
 * template renders a complete, presentable page the moment it is picked -
 * nothing here has to be filled in first. That is deliberate: a template
 * gallery whose every option shows "Lorem ipsum" until you write three
 * paragraphs is a gallery nobody picks from.
 *
 * It is one shape shared by all ten templates rather than a per-template
 * schema. Switching template therefore keeps the owner's words, which is what
 * anyone would expect, and is what makes trying all ten cost nothing.
 */
export type SiteContent = {
  name?: string;
  logoUrl?: string;
  accent?: string;
  eyebrow?: string;
  /** Hero. */
  headline?: string;
  subline?: string;
  heroImageUrl?: string;
  /** The primary button. Always points at the guest menu. */
  ctaLabel?: string;
  /** Story section. */
  aboutTitle?: string;
  aboutBody?: string;
  aboutImageUrl?: string;
  /** Three short selling points. */
  highlights?: { title: string; body: string }[];
  /** One line of praise, and who said it. */
  quote?: string;
  quoteBy?: string;
  /** Image URLs for the gallery strip. */
  gallery?: string[];
  /** An outside booking page, if they take reservations elsewhere. */
  bookingUrl?: string;
  bookingLabel?: string;
  /** A Google Maps embed URL (the `src` of the iframe Maps gives you). */
  mapEmbedUrl?: string;
  /** Show a few dishes pulled live from the menu. */
  showMenu?: boolean;
  showAbout?: boolean;
  showHighlights?: boolean;
  showQuote?: boolean;
  showGallery?: boolean;
  showOffers?: boolean;
  showVisit?: boolean;
  menuTitle?: string;
  galleryTitle?: string;
  visitTitle?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export type GamesConfig = {
  enabled: string[];
  spin: {
    enabled: boolean;
    cooldownHours: number;
    prizes: { label: string; weight: number; offerId: string | null }[];
  };
};

export const restaurants = pgTable('restaurants', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  tagline: text('tagline'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  hours: jsonb('hours').$type<OpeningHours>(),
  social: jsonb('social').$type<Record<string, string>>(),
  currency: text('currency').notNull().default('INR'),
  /** Percentage, e.g. 5 means 5%. */
  taxPercent: smallint('tax_percent').notNull().default(0),
  logoUrl: text('logo_url'),
  coverUrl: text('cover_url'),
  theme: themeEnum('theme').notNull().default('classic_warm'),
  /** Hex, overrides the theme's own accent when set. */
  accentColor: text('accent_color'),
  gamesConfig: jsonb('games_config').$type<GamesConfig>(),
  /* ---------------------------- public website --------------------------- */
  websiteMode: websiteModeEnum('website_mode').notNull().default('none'),
  /** `external` mode only: the site they already have. */
  websiteUrl: text('website_url'),
  /** `hosted` mode only: which template. See lib/site/templates.ts. */
  websiteTemplate: text('website_template'),
  /** The old fixed-template fields. Read only to open such a site in the builder. */
  websiteContent: jsonb('website_content').$type<SiteContent>(),
  /** The published website, as built in the builder. See lib/site/doc.ts. */
  websiteDoc: jsonb('website_doc').$type<SiteDoc>(),
  /** The builder's working copy, saved as the owner edits. Not public. */
  websiteDraft: jsonb('website_draft').$type<SiteDoc>(),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
});

/* -------------------------------------------------------------------------- */
/* tables (physical restaurant tables)                                        */
/* -------------------------------------------------------------------------- */

export const diningTables = pgTable(
  'tables',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    label: text('label'),
    /** Opaque token embedded in the QR, so table ids are not guessable. */
    qrToken: text('qr_token').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('tables_qr_token_key').on(t.qrToken),
    uniqueIndex('tables_restaurant_number_key').on(t.restaurantId, t.number),
  ],
);

/* -------------------------------------------------------------------------- */
/* categories + menu items                                                    */
/* -------------------------------------------------------------------------- */

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [index('categories_restaurant_idx').on(t.restaurantId, t.sortOrder)],
);

export const menuItems = pgTable(
  'menu_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    /** Minor units. 24900 = ₹249.00 */
    price: integer('price').notNull(),
    imageUrl: text('image_url'),
    isVeg: boolean('is_veg').notNull().default(true),
    tags: text('tags').array().notNull().default([]),
    isAvailable: boolean('is_available').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('menu_items_restaurant_idx').on(t.restaurantId),
    index('menu_items_category_idx').on(t.categoryId, t.sortOrder),
  ],
);

/* -------------------------------------------------------------------------- */
/* customers                                                                  */
/* -------------------------------------------------------------------------- */

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** E.164 without the plus, e.g. 919876543210 */
    mobile: text('mobile').notNull(),
    /**
     * Where this guest's verification codes go. Set by the first code they
     * verify and kept from then on: a later code for this mobile number goes
     * here, not to whatever address is typed, so knowing someone's number is
     * not enough to sign in as them. Null for guests verified before email.
     */
    email: text('email'),
    dob: date('dob'),
    mobileVerifiedAt: timestamp('mobile_verified_at', { withTimezone: true }),
    visitCount: integer('visit_count').notNull().default(0),
    /** Minor units. */
    totalSpent: bigint('total_spent', { mode: 'number' }).notNull().default(0),
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true }),
    marketingConsent: boolean('marketing_consent').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('customers_restaurant_mobile_key').on(t.restaurantId, t.mobile),
    index('customers_dob_idx').on(t.restaurantId, t.dob),
  ],
);

/* -------------------------------------------------------------------------- */
/* otp_requests                                                               */
/* -------------------------------------------------------------------------- */

export const otpRequests = pgTable(
  'otp_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    mobile: text('mobile').notNull(),
    /** The address this code was emailed to; the guest's email once verified. */
    email: text('email'),
    /** sha256(code + SESSION_SECRET). The plain code never touches the DB. */
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: smallint('attempts').notNull().default(0),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('otp_mobile_idx').on(t.restaurantId, t.mobile, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/* offers                                                                     */
/* -------------------------------------------------------------------------- */

export const offers = pgTable(
  'offers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    type: offerTypeEnum('type').notNull(),
    /** percent -> 1..100 | flat -> minor units | free_item -> unused */
    value: integer('value').notNull().default(0),
    /** free_item only: the item given away. */
    freeItemId: uuid('free_item_id').references(() => menuItems.id, {
      onDelete: 'set null',
    }),
    /** Uppercase coupon code; null = auto-applied / personal offer. */
    code: text('code'),
    /** Minor units. */
    minOrder: integer('min_order').notNull().default(0),
    audience: offerAudienceEnum('audience').notNull().default('all'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    /** 0 = unlimited */
    usageLimit: integer('usage_limit').notNull().default(0),
    perCustomerLimit: integer('per_customer_limit').notNull().default(1),
    usedCount: integer('used_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    bannerUrl: text('banner_url'),
    /** Hidden from the Offers tab - used for spin-to-win prizes. */
    isPrize: boolean('is_prize').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index('offers_restaurant_idx').on(t.restaurantId, t.isActive),
    uniqueIndex('offers_restaurant_code_key').on(t.restaurantId, t.code),
  ],
);

/* -------------------------------------------------------------------------- */
/* orders                                                                     */
/* -------------------------------------------------------------------------- */

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    orderNumber: text('order_number').notNull(),
    checkoutKey: uuid('checkout_key'),
    checkoutFingerprint: text('checkout_fingerprint'),
    tableId: uuid('table_id').references(() => diningTables.id, {
      onDelete: 'set null',
    }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    status: orderStatusEnum('status').notNull().default('new'),
    /** All minor units. */
    subtotal: integer('subtotal').notNull(),
    discount: integer('discount').notNull().default(0),
    tax: integer('tax').notNull().default(0),
    total: integer('total').notNull(),
    offerSnapshot: jsonb('offer_snapshot').$type<{
      id: string; title: string; type: OfferType; value: number;
    }>(),
    offerId: uuid('offer_id').references(() => offers.id, {
      onDelete: 'set null',
    }),
    note: text('note'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('orders_restaurant_number_key').on(
      t.restaurantId,
      t.orderNumber,
    ),
    index('orders_status_idx').on(t.restaurantId, t.status, t.createdAt),
    index('orders_customer_idx').on(t.customerId),
    uniqueIndex('orders_checkout_key').on(t.restaurantId, t.customerId, t.checkoutKey),
  ],
);

// Keep mail routing details out of order objects returned to guest screens.
export const billThreads = pgTable('bill_threads', {
  orderId: uuid('order_id').primaryKey().references(() => orders.id, { onDelete: 'cascade' }),
  recipient: text('recipient').notNull(),
  subject: text('subject').notNull(),
  providerId: text('provider_id'),
  messageId: text('message_id'),
});

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    menuItemId: uuid('menu_item_id').references(() => menuItems.id, {
      onDelete: 'set null',
    }),
    /** Snapshots so history survives menu edits. */
    nameSnapshot: text('name_snapshot').notNull(),
    priceSnapshot: integer('price_snapshot').notNull(),
    quantity: smallint('quantity').notNull(),
    note: text('note'),
    ...timestamps,
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
);

export const offerRedemptions = pgTable(
  'offer_redemptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => offers.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    index('redemptions_offer_customer_idx').on(t.offerId, t.customerId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Infrastructure tables                                                      */
/* -------------------------------------------------------------------------- */

/** Atomic per-day order number counter. */
export const counters = pgTable(
  'counters',
  {
    key: text('key').primaryKey(),
    value: integer('value').notNull().default(0),
    ...timestamps,
  },
);

/**
 * Durable fixed-window rate limiting. Serverless functions do not share
 * memory, so the window has to live in the database.
 */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  windowStart: timestamp('window_start', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Spin-to-win plays, for the per-device/customer cooldown. */
export const gamePlays = pgTable(
  'game_plays',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    game: text('game').notNull(),
    customerId: uuid('customer_id').references(() => customers.id, {
      onDelete: 'cascade',
    }),
    deviceId: text('device_id'),
    prizeLabel: text('prize_label'),
    offerId: uuid('offer_id').references(() => offers.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    index('game_plays_lookup_idx').on(
      t.restaurantId,
      t.game,
      t.deviceId,
      t.createdAt,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* users + memberships (who may sign into which dashboard)                    */
/* -------------------------------------------------------------------------- */

/**
 * A person, not a tenant. One login can hold several restaurants, which is
 * what a small group with two outlets actually looks like, and what a platform
 * operator needs in order to open any of them.
 *
 * The password lives here as a scrypt digest (see lib/password.ts). It is never
 * read back - only verified - so nothing in the app needs it in plain form.
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Always stored lower-cased and trimmed, so the unique index is the check. */
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name'),
  /** The platform operator: may sign into any restaurant, not just their own. */
  isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  /**
   * Sessions issued before this moment are refused. It is what makes changing
   * a password sign out the other devices, rather than leaving tokens that
   * were minted with the old one valid for the rest of their eight hours.
   */
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  ...timestamps,
});

export const members = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    role: memberRoleEnum('role').notNull().default('owner'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('memberships_user_restaurant_idx').on(t.userId, t.restaurantId),
    index('memberships_restaurant_idx').on(t.restaurantId),
  ],
);

/* -------------------------------------------------------------------------- */
/* domains (custom hostnames an owner has connected)                          */
/* -------------------------------------------------------------------------- */

/**
 * Only CUSTOM hostnames live here.
 *
 * The platform's own addresses - menu-<slug>.<platform> and
 * admin-<slug>.<platform> - are derived from the slug at request time, not
 * stored. That keeps this table small, means a new restaurant needs no row to
 * be reachable, and means renaming the platform domain is an environment
 * change rather than a migration over every tenant.
 *
 * A row is reachable only once `verifiedAt` is set, which happens when the TXT
 * record we asked for actually appears in DNS. Until then an unverified row is
 * inert: without that check anyone could claim a hostname they do not own and
 * have this deployment answer for it.
 */
export const domains = pgTable(
  'domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    /** Lower-cased, no port, no trailing dot. The unique index is the check. */
    hostname: text('hostname').notNull().unique(),
    surface: surfaceEnum('surface').notNull(),
    /** The value that must appear in a TXT record at _qrmenu.<hostname>. */
    verificationToken: text('verification_token').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    /** When set, this is the hostname used to build links and QR codes. */
    isPrimary: boolean('is_primary').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index('domains_restaurant_idx').on(t.restaurantId, t.surface),
  ],
);

/* -------------------------------------------------------------------------- */
/* password_tokens (one-time "set your password" links)                       */
/* -------------------------------------------------------------------------- */

/**
 * A link that lets one person choose a password, once.
 *
 * Only the sha256 of the token is stored. The plain token exists in the link
 * and nowhere else, so a copy of this table cannot be turned into working
 * links. A row is spent by stamping `usedAt` in the same statement that checks
 * it, so two clicks on the same link cannot both succeed.
 */
export const passwordTokens = pgTable(
  'password_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    /** `setup` for a new owner, `reset` for a forgotten password. */
    purpose: text('purpose').notNull().default('setup'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    /** Who issued it: a platform admin, or null for the signup flow. */
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('password_tokens_hash_key').on(t.tokenHash),
    index('password_tokens_user_idx').on(t.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/* signups ("Get started" requests from the landing page)                     */
/* -------------------------------------------------------------------------- */

/**
 * Someone asked for a restaurant. Nothing is created yet: the platform console
 * turns a request into a restaurant (status `converted`). When a payment
 * provider is chosen, paying will slot in between the form and that step.
 *
 * The address they asked for is not reserved by this row; it is checked again
 * when the restaurant is actually created.
 */
export const signups = pgTable(
  'signups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    restaurantName: text('restaurant_name').notNull(),
    slug: text('slug').notNull(),
    ownerName: text('owner_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    city: text('city'),
    message: text('message'),
    /** new | contacted | converted | rejected */
    status: text('status').notNull().default('new'),
    restaurantId: uuid('restaurant_id').references(() => restaurants.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [index('signups_status_idx').on(t.status, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/* audit_log (what was done in the platform console)                          */
/* -------------------------------------------------------------------------- */

/**
 * Append-only. The actor's email is copied in as well as their id, so the log
 * still says who did something after that account is deleted.
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    /** e.g. restaurant.create, restaurant.suspend, owner.setup_link */
    action: text('action').notNull(),
    restaurantId: uuid('restaurant_id').references(() => restaurants.id, {
      onDelete: 'set null',
    }),
    detail: jsonb('detail').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('audit_log_created_idx').on(t.createdAt),
    index('audit_log_restaurant_idx').on(t.restaurantId, t.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Relations (for drizzle's relational queries)                               */
/* -------------------------------------------------------------------------- */

export const categoriesRelations = relations(categories, ({ many, one }) => ({
  items: many(menuItems),
  restaurant: one(restaurants, {
    fields: [categories.restaurantId],
    references: [restaurants.id],
  }),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  category: one(categories, {
    fields: [menuItems.categoryId],
    references: [categories.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  table: one(diningTables, {
    fields: [orders.tableId],
    references: [diningTables.id],
  }),
  offer: one(offers, { fields: [orders.offerId], references: [offers.id] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const domainsRelations = relations(domains, ({ one }) => ({
  restaurant: one(restaurants, {
    fields: [domains.restaurantId],
    references: [restaurants.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(members),
}));

export const membersRelations = relations(members, ({ one }) => ({
  user: one(users, { fields: [members.userId], references: [users.id] }),
  restaurant: one(restaurants, {
    fields: [members.restaurantId],
    references: [restaurants.id],
  }),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
}));

/* -------------------------------------------------------------------------- */
/* Inferred types                                                             */
/* -------------------------------------------------------------------------- */

export type Restaurant = typeof restaurants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Domain = typeof domains.$inferSelect;
export type DiningTable = typeof diningTables.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type MenuItem = typeof menuItems.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Offer = typeof offers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type OfferType = (typeof offerTypeEnum.enumValues)[number];
export type OfferAudience = (typeof offerAudienceEnum.enumValues)[number];
export type ThemeName = (typeof themeEnum.enumValues)[number];
export type MemberRole = (typeof memberRoleEnum.enumValues)[number];
export type Surface = (typeof surfaceEnum.enumValues)[number];
export type WebsiteMode = (typeof websiteModeEnum.enumValues)[number];
