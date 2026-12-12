# PRD: QR Restaurant Menu & Retention SaaS

*Version 1.0 · Prepared for Sushabhan · Status: Ready to build*

## 1. Overview

A mobile-first SaaS for restaurants. Each table carries a QR code. Guests scan it, browse the menu, order, and are captured as verified customers (name, date of birth, mobile). The owner uses a separate admin dashboard to manage menu, offers, branding, and customers. The product serves two goals:

- **Retain** existing customers: verified identity, order history, birthday and win-back offers, games that bring people back.
- **Acquire** new customers: frictionless first scan, a visible offers tab, shareable experience.

## 2. Goals and Non-Goals

**Goals**

- Scan to menu in under 3 seconds on a mid-range phone over 4G.
- Capture a verified customer record on every order.
- Give the owner full control of content and look without code.
- Make the customer app feel native on mobile.

**Non-goals for v1**

- Online payment gateway (pay at counter/table; add later).
- Delivery, reservations, inventory, staff roles.
- Native iOS/Android apps (mobile web only).

## 3. Users

| User | Need |
| --- | --- |
| Guest (customer) | See menu fast, order easily, get offers, play while waiting |
| Restaurant owner/admin | Edit everything, see orders, know and re-engage customers |

## 4. Assumptions (change if wrong)

- v1 serves **one restaurant per deployment**, but every table carries `restaurant_id` so multi-tenant SaaS is a later switch, not a rewrite.
- Payment happens offline in v1.
- OTP is sent by SMS through a provider (see Open Questions).

## 5. Tech Stack

- **Framework:** Next.js (App Router) + TypeScript, one codebase with `/` (customer) and `/admin` (dashboard).
- **Styling:** Tailwind CSS with CSS-variable design tokens (powers the themes).
- **Database:** Neon (serverless Postgres) via Drizzle ORM or Prisma.
- **Auth (admin):** credentials from `.env`, signed httpOnly session cookie (JWT via `jose`).
- **OTP:** SMS provider (MSG91 for India, or Twilio), OTPs stored hashed in DB.
- **Games:** Phaser 3 (or lightweight React mini-games); see section 8.
- **Images:** Cloudinary or Vercel Blob for menu photos.
- **Hosting:** Vercel.

### Environment variables

```
DATABASE_URL=            # Neon connection string
ADMIN_EMAIL=
ADMIN_PASSWORD=
SESSION_SECRET=          # 32+ random chars
SMS_PROVIDER_KEY=
SMS_SENDER_ID=
IMAGE_STORAGE_KEY=
NEXT_PUBLIC_APP_URL=
```

## 6. Customer App (Mobile-First)

Design for a 360–430px viewport first. Bottom tab bar with three tabs: **Menu · Offers · Play Games**. Touch targets of at least 44px. Sticky cart bar.

### 6.1 Entry via QR

- QR encodes `https://app.com/?table=<tableId>`. The table number is stored in the session and attached to the order.
- Each table has its own QR; the admin can download or print all of them.

### 6.2 Menu tab

- Category chips (sticky, horizontally scrollable) and search.
- Item card: photo, name, description, price, veg/non-veg marker, tags (Bestseller, Spicy), availability.
- Item detail sheet with variants/add-ons (optional in v1) and quantity.
- Add to cart with a floating cart bar showing item count and total.

### 6.3 Cart and Checkout

1. Review cart (edit quantity, remove, add note).
2. **Identity step:** if the device has no verified session, ask for **Name, Date of Birth, Mobile number**.
3. Send OTP, enter the 6-digit code, verify.
4. Apply an eligible offer (auto-suggested or by code).
5. Place order → confirmation screen with order number and live status.

Returning guests: the verified session skips steps 2–3 (the mobile number is recognised, details are prefilled).

### 6.4 Offers tab

- List of active offers (banner, title, terms, validity).
- Personal offers appear when eligible (birthday week, returning-customer, win-back).
- Tap to apply to the cart.

### 6.5 Play Games tab

- Game grid with 3–5 casual games (e.g., Memory Match, 2048, Tic-Tac-Toe, Snake, Spin-to-win).
- Games run client-side, fully responsive, with sound off by default.
- Optional retention hook: a daily Spin-to-Win that grants an offer (admin-configurable prizes).

### 6.6 Themes (2–3 selectable styles)

The admin picks one theme; the customer app renders from CSS-variable tokens (colours, radius, fonts, card style).

| Theme | Look |
| --- | --- |
| **Classic Warm** | Cream background, serif headings, rounded cards, earthy accents; suits cafés and family restaurants |
| **Modern Dark** | Near-black background, neon accent, bold sans-serif, glow shadows; suits bars and fast food |
| **Minimal Fresh** | White space, thin borders, one accent colour, compact list layout; suits fine dining and bakeries |

Admin can also override the accent colour and upload a logo and cover image.

## 7. Admin Dashboard (`/admin`)

### 7.1 Authentication

- Login page checks `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` using a timing-safe comparison.
- On success, issue a signed, httpOnly, secure, SameSite=Lax session cookie (8h expiry).
- Middleware protects all `/admin/*` routes and `/api/admin/*` endpoints.
- Rate-limit login (5 attempts per 15 min per IP); logout button; no public sign-up.

### 7.2 Modules

| Module | Capabilities |
| --- | --- |
| **Orders** | Live list (auto-refresh), filter by status/table, update status (New → Preparing → Ready → Served / Cancelled), order detail |
| **Menu** | CRUD for categories and items; image upload; price, description, tags, veg flag; availability toggle; reorder by drag-and-drop |
| **Offers** | CRUD offers: type (percent, flat, free item), code, min order value, validity dates, audience (all, new, returning, birthday), usage limit, active toggle |
| **Customers** | Searchable list: name, mobile, DOB, visits, total spend, last visit; birthdays this month; CSV export |
| **Tables & QR** | Add tables, generate and download QR per table, bulk print sheet |
| **Appearance** | Theme selector with live preview, accent colour, logo, cover image |
| **Games** | Enable/disable games; configure Spin-to-Win prizes |
| **Profile** | Restaurant name, phone, email, address, opening hours, social links, currency, GST/tax % |

The admin can edit everything on the customer side without touching code.

## 8. Games Implementation

- **Recommended:** Phaser 3 for canvas games, or small React components for puzzle games. Load each game lazily (dynamic import) to keep the menu fast.
- **Alternative:** embed licensed HTML5 games via iframe from a game-distribution partner. Check licensing and ad policy, because third-party ads inside a restaurant app can harm the brand.
- Performance budget: games load only when the tab is opened; target under 300 KB per game.

## 9. Data Model (Postgres on Neon)

All tables include `id`, `created_at`, `updated_at`, and `restaurant_id`.

- **restaurants** — name, phone, email, address, hours (jsonb), currency, tax\_percent, logo\_url, cover\_url, theme (enum), accent\_color, games\_config (jsonb)
- **tables** — number, label, qr\_token
- **categories** — name, sort\_order, is\_active
- **menu\_items** — category\_id, name, description, price, image\_url, is\_veg, tags\[\], is\_available, sort\_order
- **customers** — name, mobile (unique per restaurant), dob, mobile\_verified\_at, visit\_count, total\_spent, last\_visit\_at
- **otp\_requests** — mobile, code\_hash, expires\_at, attempts, consumed\_at
- **orders** — order\_number, table\_id, customer\_id, status, subtotal, discount, tax, total, offer\_id, note
- **order\_items** — order\_id, menu\_item\_id, name\_snapshot, price\_snapshot, quantity
- **offers** — title, description, type, value, code, min\_order, audience, starts\_at, ends\_at, usage\_limit, used\_count, is\_active, banner\_url
- **offer\_redemptions** — offer\_id, customer\_id, order\_id

## 10. API Surface (summary)

**Public**

- `GET /api/menu`, `GET /api/offers`, `GET /api/restaurant`
- `POST /api/otp/send`, `POST /api/otp/verify`
- `POST /api/orders`, `GET /api/orders/:id` (status polling)

**Admin (session required)**

- `POST /api/admin/login`, `POST /api/admin/logout`
- CRUD under `/api/admin/{categories,items,offers,tables,customers,orders}`
- `PUT /api/admin/restaurant`, `PUT /api/admin/appearance`, `PUT /api/admin/games`

## 11. Security and Compliance

- OTP: 6 digits, 5-minute expiry, max 5 attempts, max 3 sends per number per hour, stored hashed.
- Validate all inputs server-side (Zod). Parameterised queries only.
- Collects personal data (name, DOB, mobile): show a consent line and privacy policy link at checkout; follow India's DPDP Act requirements; allow the admin to delete a customer on request.
- Never expose the admin credentials or OTP codes to the client; secure headers; HTTPS only.
- Block repeat orders from spam by rate-limiting `POST /api/orders` per session.

## 12. Non-Functional Requirements

- Lighthouse mobile score of 90+ for performance; first load under 150 KB JS before games.
- Works on Android Chrome and iOS Safari; no horizontal scrolling at 360px.
- Image optimisation (WebP, lazy loading); menu cached with revalidation when the admin saves.
- Accessible: contrast AA, labelled inputs, keyboard-usable admin.

## 13. Success Metrics

- Scan-to-first-add-to-cart rate and OTP completion rate.
- Percentage of orders from returning verified customers.
- Offer redemption rate and birthday-offer redemption rate.
- Games tab engagement and its effect on repeat visits.

## 14. Milestones

| Phase | Scope |
| --- | --- |
| 1. Foundation | Next.js setup, Neon schema and migrations, theme tokens, admin login |
| 2. Menu and Orders | Menu CRUD, customer menu tab, cart, order placement, admin orders view |
| 3. Identity | Checkout form, OTP send/verify, customer records and returning-guest flow |
| 4. Offers | Offers CRUD, offers tab, apply at checkout, audience rules |
| 5. Themes and Profile | Three themes, appearance and profile settings, QR generator |
| 6. Games | Games tab, 3+ games, optional Spin-to-Win |
| 7. Polish | Performance, security review, deploy, seed data |

## 15. Acceptance Criteria (highlights)

- Scanning a table QR opens the Menu tab with that table pre-selected.
- Checkout cannot complete without name, DOB, and a verified mobile number.
- Changing a menu item, offer, theme, or profile field in admin shows on the customer app within a few seconds of a refresh.
- All `/admin` routes redirect to login without a valid session.
- The app is fully usable at 360px width, with three bottom tabs: Menu, Offers, Play Games.

## 16. Open Questions

1. Which SMS provider and sender ID will you use (India needs DLT registration for MSG91/Twilio)?
2. Single restaurant per deployment now, or true multi-tenant from day one?
3. Do you want online payments (Razorpay) in v1 or later?
4. Should games be built in-house (Phaser) or embedded from a partner?

## 17. Ready-to-Paste Build Prompt

> Build a mobile-first Next.js (App Router, TypeScript, Tailwind) web app using Neon Postgres with Drizzle ORM. Customer side: QR-based restaurant menu opened via `?table=<id>`, with a bottom tab bar (Menu, Offers, Play Games). Menu has category chips, search, item cards, and a floating cart. At checkout, require name, date of birth, and mobile number, verify the mobile via SMS OTP (hashed, 5-minute expiry, rate-limited), then place the order. Offers tab lists active and personalised offers (birthday, returning, new) that can be applied at checkout. Play Games tab lazy-loads 3+ casual games using Phaser 3. Provide three admin-selectable themes (Classic Warm, Modern Dark, Minimal Fresh) using CSS-variable tokens. Admin side at `/admin`: login using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` with a signed httpOnly session cookie and rate limiting. Modules: Orders (live status updates), Menu CRUD with image upload, Offers CRUD, Customers list with CSV export, Tables and QR generator, Appearance (theme, accent, logo), Games config, Restaurant profile. Include a seed script, Zod validation, and a README with setup steps and the env variable list. Follow the PRD sections 6–11 exactly.
