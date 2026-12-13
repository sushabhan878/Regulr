# Platform plan: master console, landing page, self-signup

Turning the restaurant app into a product other restaurants sign up for. Two
deployables, one database:

| Address | What | Where it runs |
|---|---|---|
| `yourdomain.com` | Landing page, `/signup` request form | Restaurant app, Cloudflare Worker |
| `menu-<slug>.yourdomain.com` | A restaurant's guest menu | Restaurant app |
| `admin-<slug>.yourdomain.com` | A restaurant's dashboard; its owners sign in here (no shared sign-in) | Restaurant app |
| `admin.yourdomain.com` | **Platform console**: all restaurants, signups, activity | `platform-admin/`, Vercel |

**Payments are out of scope until you choose a provider.** The landing page
says pricing is coming soon, and signup is a request you approve by hand.

## How the pieces talk

- **The console reads** the shared Neon database directly (lists, stats,
  activity log, signup requests).
- **The console writes** through the restaurant app's internal API,
  `/api/internal/platform/*`, for anything the guest side must notice at once:
  create a restaurant, suspend or reactivate, issue a set-password link, open a
  restaurant's dashboard. Each call is HMAC-signed with `PLATFORM_API_SECRET`
  (timestamp + method + path + body, 5-minute window). Unsigned or badly signed
  calls get a 404, and with no secret set the API does not exist.
  Going through the app keeps one copy of the setup logic and lets it clear
  its caches, so a suspended menu goes offline straight away.
- **Sign-in to the console** uses the same `users` table: only
  `is_platform_admin = true` accounts get in, with the console's own cookie on
  its own domain. Each request re-reads the account.
- **Open dashboard** gets a one-minute, single-use ticket from the restaurant
  app and signs the operator in on that restaurant's admin address in a new tab.
- **New owners** get a set-password link (48 hours, single use, hashed in the
  database) instead of a password someone has to send them.
- **Migrations** belong to the restaurant app (`drizzle/`). The console has no
  schema of its own.

## Signup flow (no payment)

1. A restaurant fills in the form at `yourdomain.com/signup`: restaurant name,
   owner name, city, email, phone. Rate-limited (5 an hour per IP, 80 a day in
   all), with a honeypot.
2. The restaurant is created at once, empty: no sample menu or tables, the
   owner adds their own. Its address is derived from the name
   (`admin-<slug>.yourdomain.com`).
3. The owner gets an email from `no-reply@yourdomain.com` (Resend) with a
   thank-you, their dashboard address, their email and a generated
   8-character password. The email is sent inside the setup transaction: if it
   fails, nothing is kept and the form asks them to try again.
4. An email that already has an account creates nothing and keeps its
   password; that address gets a note with its dashboard links instead.
5. The request is kept in `signups` (status `converted`) for the console.

When a payment provider is chosen, payment goes before step 2.

## Built (Phase 1)

- Restaurant app: landing page, signup form and API, internal platform API,
  handoff and set-password routes, migrations `0005_platform_console` and
  `0006_signups` (both additive: `password_tokens`, `audit_log`, `signups`).
- `platform-admin/`: sign-in, overview stats, restaurant list with search and
  filters, add restaurant, suspend/reactivate, owner link, open dashboard,
  signup requests, activity log. See `platform-admin/README.md` for deploying.

## Next phases

### Phase 2: Monitoring
Per-restaurant health in the console (orders today, last order, errors),
Cloudflare request counts and Neon storage. Needs a read-only Cloudflare API
token and a Neon API key. Hourly checks need a scheduler: Vercel Hobby crons run
once a day, so use a Cloudflare Cron Trigger on the Worker or Vercel Pro.

### Phase 3: Payments and automatic signup
Waits for your choice of provider. The plan stays: checkout after the form,
signature-checked webhook, provisioning that is a no-op when repeated for the
same payment, then the set-password link sent by email.

### Phase 4: Subscriptions
Plans, renewals, grace periods, suspending on non-payment, invoices with GST.

## Decisions still needed from you

- **Domain**, so `PLATFORM_DOMAIN` can be set and the landing page goes live.
- **Payment provider**, when you are ready.
- **Email sender** (for example Resend) for set-password links and signup
  notifications; until then links are copied from the console.
- **Brand name and contact details** for the landing page
  (`NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`,
  `NEXT_PUBLIC_CONTACT_WHATSAPP`).
