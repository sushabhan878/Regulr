# QR Restaurant Menu & Retention SaaS

A mobile-first web app for restaurants. Each table carries a QR code: guests
scan it, browse the menu, order from their seat, and are captured as **verified
customers** (name, date of birth, OTP-verified mobile). The owner runs
everything — menu, offers, branding, games, customers — from `/admin`, without
touching code.

Built to the PRD in [`PRD QR Restaurant Menu & Retention SaaS.md`](./PRD%20QR%20Restaurant%20Menu%20%26%20Retention%20SaaS.md).

| | |
| --- | --- |
| **Guest app** | `/` Menu · `/offers` Offers · `/games` Play Games · cart, OTP checkout, live order status |
| **Owner dashboard** | `/admin` overview, orders, menu, offers, customers, tables & QR, appearance, games, profile and website editor |
| **Stack** | Next.js 15 (App Router) · TypeScript · Tailwind · Neon Postgres · Drizzle ORM |
| **Free services** | Neon (database) · Cloudinary (images) · Vercel (hosting) · Fast2SMS / MSG91 / Twilio trial (SMS) |
| **First-load JS** | 121–127 KB on every guest screen (budget: 150 KB) |

---

## 1. Quick start

```bash
cp .env.example .env     # a .env with a random SESSION_SECRET is already here
# fill in DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD

npm install
npm start
```

That is the whole thing. `npm start` checks the configuration, creates the
tables if the database is empty, loads the demo restaurant if there is no
content, and then starts the server. Each step is skipped once it has been
done, so running it every day is safe — it will never overwrite a menu you
have edited.

**There is nothing to run alongside it.** No Docker, no local Postgres, no
background service: the database is Neon, which is hosted, so the only moving
part on your machine is Node.

Then open:

- **http://localhost:3000** — the guest app
- **http://localhost:3000/?table=\<qrToken\>** — as if a QR was scanned
- **http://localhost:3000/admin** — the dashboard (the first start turns `ADMIN_EMAIL` / `ADMIN_PASSWORD` into a real owner account; sign in with those)
- **http://localhost:3000/api/health** — config and database smoke test

With `SMS_PROVIDER=console` (the default) no SMS is sent: the OTP is printed to
the terminal **and** shown on the checkout screen, so you can test the whole
flow with nothing connected.

---

### Publish a restaurant website

In the dashboard, open **Profile → Website**, choose **Use a template**, and
enable it. **Customize your website** appears in the sidebar for owners and
managers. Choose a design, edit the page, use **Preview** to check desktop and
mobile, then choose **Publish changes**. Switching designs keeps your edits.
Menu items, offers, opening hours, address and contact details come from the
dashboard’s Menu, Offers and Profile pages.

The public website is at `/site` on a single-restaurant installation. With
`PLATFORM_DOMAIN`, the restaurant gets a dedicated website hostname. Connect
and verify a **Website** domain under **Profile → Web addresses** to use it
as the public address. Keep **Existing website** selected if you already
host the site elsewhere.

## 2. Getting the free services

### Neon — Postgres (required)

1. Sign up at **https://neon.tech** — free tier, no card.
2. Create a project. Any region close to your diners is fine; the default
   Postgres version works.
3. Click **Connect** in the top nav. The *Connect to your branch* modal opens
   with **Connection pooling** already on — leave it on and copy the string
   with the copy icon. The pooled host has `-pooler` in it.
4. Paste it into `.env` as `DATABASE_URL`, keeping `?sslmode=require`.
5. `npm run doctor` — it connects and tells you whether the tables exist.
6. `npm run db:push && npm run db:seed`.

Why pooled: a serverless function opens a new short-lived connection on every
cold start, and Neon's pooler is what keeps that from exhausting the connection
limit. Neon suggests the **direct** string (the same URL without `-pooler`) for
migrations and dumps, so if `db:push` ever stalls on a DDL statement, run it
once against the direct string and switch back afterwards.

> Free Neon projects **suspend after about five minutes idle**. The first
> request afterwards pays roughly a second of wake-up time. That is fine for a
> restaurant in service, and it is why `/api/health` is worth hitting before a
> dinner rush.

### Cloudinary — menu photos (optional)

1. Sign up at **https://cloudinary.com** — free tier, no card.
2. Your **Cloud name** is on the dashboard, under *Product Environment*.
3. Your **API key** and **API secret** are under **Settings → API Keys**
   (`console.cloudinary.com/app/settings/api-keys`). Reveal the secret and copy
   both.
4. Put all three into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and
   `CLOUDINARY_API_SECRET`.
5. `npm run doctor` — it calls Cloudinary's `/ping` and will tell you if the
   pair is rejected.

Uploads go **straight from the browser to Cloudinary** using a short-lived
signature from `/api/admin/upload` — the file never passes through this app, so
it cannot hit a serverless body-size or timeout limit.

Not configured? The admin's photo field says so plainly and upload is disabled.
Every other part of the dashboard still works, and items simply show a
placeholder instead of a photo.

### SMS OTP (optional for development, required in production)

| Provider | Set `SMS_PROVIDER` to | Notes |
| --- | --- | --- |
| None (development) | `console` | Code printed to the server log and shown on screen |
| Fast2SMS | `fast2sms` | India, free trial credits. `SMS_PROVIDER_KEY` |
| MSG91 | `msg91` | India. `SMS_PROVIDER_KEY`, `SMS_SENDER_ID`, `SMS_TEMPLATE_ID` |
| Twilio | `twilio` | Global, trial credits. `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |

> **India:** transactional SMS needs **DLT registration** of your entity, sender
> ID and message template with your provider before real numbers receive
> anything. Until that clears, leave `SMS_PROVIDER=console`. For MSG91, set
> `SMS_TEMPLATE_ID` to use the DLT-compliant flow route.

Adding another provider is one function in [`lib/sms.ts`](./lib/sms.ts).

### Vercel — hosting (free)

1. Push this folder to a Git repository.
2. Import it at **https://vercel.com** — the framework is detected.
3. Add every variable from `.env.example` in **Settings → Environment
   Variables**, with `NEXT_PUBLIC_APP_URL` set to your real URL (the QR codes
   embed it).
4. Deploy, then visit `/api/health`.

---

## 3. Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | Neon pooled connection string |
| `ADMIN_EMAIL` | — | Creates the **first** owner account, nothing more. Safe to remove afterwards |
| `ADMIN_PASSWORD` | — | Becomes that account's password, hashed with scrypt on first run |
| `SESSION_SECRET` | ✅ | 32+ random chars. Signs session cookies and salts OTP hashes |
| `NEXT_PUBLIC_APP_URL` | ✅ in prod | Origin embedded in every table QR code |
| `PLATFORM_DOMAIN` | — | Set it for multi-tenant hostnames; unset serves one restaurant |
| `HOST_PATTERN` | — | `flat` (default), `sub` or `nested` — see section 6 |
| `RESTAURANT_SLUG` | — | Which restaurant row this deployment serves (default `demo`) |
| `APP_TIMEZONE` | — | The restaurant's IANA time zone (default `Asia/Kolkata`). Sets when daily order numbers restart and what "today" means on the dashboard |
| `SMS_PROVIDER` | — | `console` \| `fast2sms` \| `msg91` \| `twilio` |
| `SMS_PROVIDER_KEY`, `SMS_SENDER_ID`, `SMS_TEMPLATE_ID` | — | Provider credentials |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | — | Twilio only |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | — | Image uploads |

Generate a secret: `openssl rand -base64 48`

---

## 4. Scripts

| Command | What it does |
| --- | --- |
| `npm start` | **Check config, set up the database if needed, and run the app** |
| `npm run dev` | Development server only, assuming the database is ready |
| `npm run build` / `npm run serve` | Production build, then serve it |
| `npm run doctor` | Check `.env`, the database, accounts, Cloudinary and SMS, and say what to fix |
| `npm run db:owner` | Create the first owner account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (does nothing once one exists) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next core-web-vitals) |
| `npm run db:push` | Push the schema straight to Neon (fastest for a new database) |
| `npm run db:generate` | Write a SQL migration into `drizzle/` from schema changes |
| `npm run db:migrate` | Apply the migrations in `drizzle/` |
| `npm run db:seed` | Reset **this restaurant's** content and insert the demo data |
| `npm run db:reset` | Drop and recreate the whole `public` schema (dev only) |
| `npm run db:studio` | Drizzle Studio, a browser UI for the data |
| `npm run setup` | `db:push` + `db:seed` |

---

## 5. How it is put together

```
app/
  (customer)/            guest app — menu, offers, games, cart, checkout, order, privacy
  admin/
    login/               credential form (outside the dashboard shell)
    (dash)/              dashboard shell + the nine modules
    tables/print/        printable A4 sheet of table QR codes
  api/
    menu|offers|restaurant|session|quote|orders|otp|games/spin|health
    admin/[resource]/    one CRUD router for every admin resource
    admin/{login,logout,restaurant,appearance,games,upload,stats,...}
components/
  ui/                    design-system primitives (button, sheet, modal, fields, toast, icons)
  customer/              guest screens
  admin/                 dashboard screens
  games/                 the seven games, one lazy chunk each
db/
  schema.ts              13 tables, every one carrying restaurant_id
  index.ts seed.ts migrate.ts reset.ts
lib/
  data/                  cached read queries (restaurant, menu, offers, orders, guest)
  admin/                 resource registry, dashboard stats, API client
  offers.ts              eligibility + pricing (pure, no DB — safe in client bundles)
  otp.ts sms.ts          verification and the pluggable SMS senders
  session.ts auth.ts     signed httpOnly cookies, admin credential check
  rate-limit.ts          fixed-window limiting, stored in Postgres
  money.ts               integer minor units in, formatted strings out
middleware.ts            admin guard, QR table capture, anonymous device id
```

### Decisions worth knowing

**Money is never a float.** Every amount is an integer in the currency's
smallest unit (paise, cents). `lib/money.ts` is the only module that knows where
the decimal point goes, and the admin forms convert at the edge.

**The client never decides a price.** The cart lives in `localStorage` for
responsiveness, but `/api/quote` and `POST /api/orders` re-price the whole order
server-side from the database, re-check offer eligibility, and recompute tax.
A tampered request cannot change a total.

**Rate limiting lives in the database.** Serverless instances do not share
memory, so an in-process counter would be defeated by a cold start. One upsert
against `rate_limits` per check gives a correct fixed window: 5 login attempts /
15 min / IP, 3 OTP sends / hour / number, 5 orders / 10 min / guest.

**Caching is tag-based.** Public reads (`restaurant`, `menu`, `offers`) go
through `unstable_cache` with tags; every admin write calls `revalidateTag`, so
a menu edit is visible to guests on their next refresh without a deploy and
without per-request database load. `npm run db:seed` is the one exception: it
writes straight to Postgres and never calls `revalidateTag`, so a running dev
server can keep serving the old menu for up to five minutes. Restart it, or
delete `.next/cache`, after seeding.

**Themes are CSS variables, not classes.** The owner's choice sets
`data-theme` on `<html>` and the accent override arrives as an inline style.
Tailwind's colour, radius, font and shadow scales all read those variables
(`tailwind.config.ts`), so a new theme is a block of CSS in
[`app/themes.css`](./app/themes.css) and one entry in `lib/theme.ts` — no
component changes. The dashboard re-declares the Minimal Fresh token set, so
changing the guest theme never changes the admin.

**One CRUD router, not thirty route files.**
[`lib/admin/resources.ts`](./lib/admin/resources.ts) holds each resource's list
query, write schema and cache tags; `/api/admin/[resource]` and
`/api/admin/[resource]/[id]` dispatch through it. Adding a resource is an entry
in that map.

**Games are in-house React, not Phaser.** Seven games — Spin to Win, Memory
Match, 2048, Tic-Tac-Toe, Snake, Burger Stack, Word Scramble — each `next/dynamic`-imported, 4–6 KB apiece,
with no third-party ads to put in front of a guest. The PRD allowed embedded
licensed games; the trade was a ~1 MB engine and someone else's ad policy
against a slower Menu tab, so they were written here instead.

**The spin prize belongs to the winner.** Prize offers are hidden from the
Offers tab, and redeeming one requires a recorded win on this device or account
in the last 7 days — knowing the code `SPIN10` is not enough.

**Multi-tenant, with the tenant in exactly two places.** Every row carries
`restaurant_id` and all reads are scoped by it, so the only question is where
that id comes from — and there are two answers, both single points.

On the guest side it comes from the **hostname**, resolved once in middleware
and forwarded on an internal header that middleware strips from every incoming
request first (`lib/tenant-headers.ts` explains why that stripping is the whole
security property). On the admin side it comes from the **signed session
cookie**, read only through `adminContext()`. Neither ever comes from a URL
path, a request body, or an environment variable, which is what makes an owner
unable to reach another's data however the request is shaped.

`RESTAURANT_SLUG` survives as the single-restaurant fallback for local
development and small installs — see section 6.

---

## 6. Web addresses and custom domains

One deployment serves many restaurants, and which one a request is for comes
from the **hostname** — not from an environment variable, and never from
anything the browser can set.

### Restaurant addresses

| | Default address | What it serves |
|---|---|---|
| Guest menu | `menu-spice-route.example.com` | The menu, offers, games, checkout |
| Dashboard | `admin-spice-route.example.com` | Sign-in and the owner's dashboard |
| Public website | `site-spice-route.example.com` | The restaurant's published template or a redirect to its existing website |
| Shared portal | `admin.example.com` | Sign in without knowing a slug; picks the restaurant |

Asking for `/admin` on a guest hostname is a 404, not a redirect — a redirect
would leak which restaurants exist on the platform and would carry a `next=`
path across origins. A session issued at one restaurant's admin address is
refused at another's, and the cookie is cleared.

Set `PLATFORM_DOMAIN` to switch this on, point one wildcard DNS record
(`*.example.com`) at the deployment, and every restaurant — present and future
— is reachable with no further setup. Leave it unset and the deployment serves
the single restaurant named by `RESTAURANT_SLUG`, which is what `npm start`
does locally.

### Why `menu-<slug>` and not `menu.<slug>`

A wildcard TLS certificate covers **exactly one label**. `*.example.com`
matches `menu-spice-route.example.com` but not `menu.spice-route.example.com`,
which is two labels deep, and Let's Encrypt will not issue `*.*.example.com` at
all. The nested shape would therefore need a certificate per restaurant, issued
by hand at signup — the one manual step a SaaS cannot have.

`HOST_PATTERN` picks between three shapes if you need a different one:

| Pattern | Address | Certificates needed |
|---|---|---|
| `flat` (default) | `menu-spice-route.example.com` | one: `*.example.com` |
| `sub` | `spice-route.menu.example.com` | `*.menu.example.com`, `*.admin.example.com` and `*.site.example.com` |
| `nested` | `menu.spice-route.example.com` | one **per restaurant** |

### An owner's own domain

Profile → Web addresses → Connect. The owner adds two DNS records: a `TXT` at
`_qrmenu.<hostname>` that proves they control the name, and a `CNAME` pointing
at their platform address.

Nothing happens until the TXT record is actually in DNS. That check is the
point: without it anyone could type `menu.some-bank.com` into the form and have
this deployment answer for it, which is a phishing primitive rather than a
feature. An unverified row is inert — it is excluded in SQL, so it cannot
resolve even by accident. The provided address keeps working throughout, so
nothing goes down while DNS propagates.

Because a custom hostname needs a database lookup to resolve, middleware
cannot keep the two sites apart for one — the edge runtime cannot reach the
driver. That check runs instead in `requireSurface()` and `adminContext()`,
on the same cached lookup the page already pays for.

### QR codes

A table's QR code is printed and stuck to a table for years, so it encodes the
restaurant's own menu address — its custom domain when it has one, the platform
address otherwise. Changing the main address tells the owner to reprint.

---

## 7. Security

- **Accounts:** every owner, manager and staff member is a row in `users` with
  their own scrypt password digest (`lib/password.ts`, N=16384). A login that is
  not recognised still runs a full verification against a dummy digest, so a
  missing account and a wrong password take the same time and the response
  cannot be used to find out who has an account. `ADMIN_EMAIL` /
  `ADMIN_PASSWORD` create the first account and are unused afterwards.
- **Tenant isolation:** the session cookie names the restaurant, and
  `adminContext()` in [`lib/auth.ts`](./lib/auth.ts) is the only way an admin
  request gets it. Nothing reads the tenant from a URL, a request body or the
  environment, so one owner's writes cannot reach another's data even on a
  shared deployment.
- **Roles:** `owner` manages the team; `manager` is everything except that;
  `staff` can work the order board but cannot change the menu, prices, settings,
  or export the customer list. Resources declare `staffCanWrite` - only orders
  do.
- **Revocation:** the session is a signed JWT with no server record, so each
  admin request re-checks the account behind it on a 20-second cache
  ([`lib/data/session-check.ts`](./lib/data/session-check.ts)). Removing someone
  or resetting their password ends their open sessions at once rather than
  letting the token run its eight hours, and a demotion applies to a dashboard
  that is already open. `passwordChangedAt` refuses any session signed before
  the change, which is what signs out the other devices.
- **Login limits:** 5 attempts per 15 minutes per IP *and* 10 per hour per email
  address. The IP limit alone misses credential stuffing, which comes from
  thousands of addresses against one account.
- **Session:** signed `httpOnly`, `secure`, `SameSite=Lax` JWT valid 8 hours.
  `middleware.ts` guards every `/admin/*` page and `/api/admin/*` endpoint, and
  every page and handler below it checks again server-side.
- **Key separation:** `SESSION_SECRET` is never used directly. Each purpose gets
  its own key derived from it by HMAC with a fixed label
  ([`lib/secrets.ts`](./lib/secrets.ts)), so the JWT signing key and the OTP
  pepper are independent values.
- **OTP:** 6 digits from `crypto.randomInt`, 5-minute expiry, 5 verify attempts,
  3 sends per restaurant per number per hour, plus a per-IP ceiling. Stored only
  as `sha256(code + mobile + otpPepper())` and compared with `timingSafeEqual`.
  The plain code is returned to the browser **only** when
  `SMS_PROVIDER=console`.
- **Input:** every request body is parsed by a Zod schema in
  [`lib/validation.ts`](./lib/validation.ts) before it reaches the database.
  Drizzle parameterises every query.
- **Order ownership:** an order can only be read by the verified guest who
  placed it; a mismatch returns 404, not 403, so ids cannot be probed.
- **QR tokens** are random, not table ids, so a guest cannot guess another
  table's code. Scanning rewrites the URL to drop `?table=`, so sharing the link
  does not hand over your table.
- **CSV export** prefixes `= + - @` with a quote, so a customer name cannot
  become a spreadsheet formula.
- Secure headers in `next.config.ts`: a CSP, `nosniff`, `SAMEORIGIN`, HSTS,
  `Cross-Origin-Opener-Policy` and a restrictive `Permissions-Policy`. The CSP
  has to allow inline and eval scripts — Next's App Router emits inline
  bootstrap code, and a nonce would mean rendering every page dynamically — so
  it is not an XSS defence; React's escaping is. What it does give is
  `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`,
  `form-action 'self'`, and host allow-lists for images and `connect-src`, so an
  injection still cannot load from or beacon to an arbitrary host. `/admin` and
  `/api` are disallowed in `robots.ts`.
- **No self-service reset.** There is no public sign-up and the app cannot be
  relied on to send email, so an owner sets a new password for anyone who
  forgets theirs (Profile → Team → the reset button). That resets their
  sessions too.

### Privacy (DPDP Act, 2023)

Checkout shows an explicit consent line and links to `/privacy`, which is
generated from the restaurant profile. The dashboard's **Customers** module can
delete a customer and their order history on request, which is the erasure right
the Act requires.

---

## 8. Accessibility and performance

- Usable at **360 px** with no horizontal scrolling; all touch targets ≥ 44 px.
- Labelled inputs, `aria-current` on tabs, live regions for toasts, visible
  focus rings, and `prefers-reduced-motion` respected.
- No webfont download in the guest app: system font stacks, so there is no
  render-blocking request. Only the public website templates load webfonts,
  bundled from `@fontsource` so nothing is fetched from a third party.
- One inline SVG icon set instead of an icon library.
- `next/image` formats set to WebP, menu photos `loading="lazy"`, the cover
  image `fetchPriority="high"`.
- Every game loads only when its tile is tapped.

---

## 9. Testing the whole flow by hand

1. `npm run db:seed`, then open **/admin → Tables & QR** and copy a table's
   QR URL (or click a QR to see it).
2. Open that URL on a phone or in a private window. The header shows the table
   number, and `?table=` disappears from the address bar.
3. Add two dishes, open the cart, apply `FIRST20`, and proceed.
4. Enter a name, a date of birth and a 10-digit mobile. The code appears on
   screen (console provider) and in the terminal.
5. Place the order. The confirmation screen polls every 10 seconds.
6. In **/admin → Orders**, move it New → Preparing → Ready → Served and watch
   the guest screen follow. With the board open, a new order arrives within 10
   seconds with a toast and a red ring around its card. Turn on **Sound** to
   hear a chime too (browsers need one tap on the page first). A background
   tab shows the count in its title.
7. Open **/offers** again: the birthday or returning-guest offers now show as
   eligible.
8. Open **/games → Spin to Win**, win a prize, and apply it to a new order.
9. Change the theme in **/admin → Appearance** and refresh the guest app.

### What is deliberately not in v1

Online payment (pay at the counter), delivery, reservations, inventory and
native apps — all non-goals in the PRD. (Staff roles were also a non-goal but
were added: see *Roles* in section 7.) The schema and the
order flow leave room for a payment provider later: the bill is already
computed server-side and stored per order.
