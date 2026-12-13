# Deploying to Cloudflare

The app runs as one Cloudflare Worker, built by the OpenNext adapter. Here's what each part uses:

| Need | Cloudflare service | Configured in |
|---|---|---|
| App hosting | Workers + Static Assets | `wrangler.jsonc` |
| Postgres (Neon) | Hyperdrive (pooled connections) | `wrangler.jsonc` → `hyperdrive`, `db/index.ts` |
| Next data cache (`unstable_cache`) | R2 | `open-next.config.ts` |
| `revalidateTag()` records | D1 | `open-next.config.ts` |
| DNS, SSL, wildcard subdomains | Cloudflare DNS + Universal SSL | dashboard |

Images stay on Cloudinary. Tables, migrations and seed data stay in Neon, managed with the existing `npm run db:*` scripts from your machine.

> **Windows:** OpenNext warns that it is "not fully compatible with Windows". The build and preview worked here on Windows, but if a build fails in a strange way, run it from WSL or use Workers Builds (step 6).

---

## 1. Log in

```powershell
npx wrangler login
```

## 2. Create the resources (once)

**Hyperdrive.** Use Neon's **direct** connection string, the one *without* `-pooler` in the host. Hyperdrive does the pooling itself. Caching is turned off because the app has its own cache, and Hyperdrive's 60-second query cache would show guests out-of-date order statuses.

```powershell
npx wrangler hyperdrive create qr-restaurant-db --caching-disabled --connection-string="postgresql://USER:PASSWORD@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require"
```

**R2 bucket** for the data cache:

```powershell
npx wrangler r2 bucket create qr-restaurant-saas-cache
```

**D1 database** for cache tags:

```powershell
npx wrangler d1 create qr-restaurant-saas-tags
```

Paste the two ids those commands print into `wrangler.jsonc`, replacing `REPLACE_ME_HYPERDRIVE_ID` and `REPLACE_ME_D1_DATABASE_ID`.

## 3. Set the secrets

Each command prompts for the value, so it never ends up in your shell history or in git.

```powershell
npx wrangler secret put DATABASE_URL
npx wrangler secret put SESSION_SECRET
npx wrangler secret put PLATFORM_API_SECRET
npx wrangler secret put RESEND_API_KEY
```

- `DATABASE_URL`: the Neon pooled URL. The app's config check requires it, and it is the fallback if the Hyperdrive binding is ever missing.
- `SESSION_SECRET`: a new random value, not the one you use locally.
- `RESEND_API_KEY`: from resend.com, after verifying your domain there. Signups email the owner their login details; without this key the signup form refuses (nothing is created).
- `PLATFORM_API_SECRET`: the same value you give the platform console on Vercel (see `platform-admin/README.md`). Without it the console cannot create or suspend restaurants.

Add these as you need them: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.

Settings that aren't secret go in `"vars"` in `wrangler.jsonc`: `HOST_PATTERN`, `APP_TIMEZONE`, plus `PLATFORM_DOMAIN` or `RESTAURANT_SLUG`. There is no SMS: guests' verification codes are emailed through Resend, like owners' login details.

**Your local `.env` is never deployed.** OpenNext normally bundles `.env` into the Worker as fallback values. `npm run cf:build` strips everything except `NEXT_PUBLIC_*` keys afterwards (`scripts/cf-strip-env.ts`), so a secret you forget to set fails loudly instead of quietly using your development value.

## 4. Set the public URL for the build

Next.js writes `NEXT_PUBLIC_APP_URL` into the code at build time. Create `.env.production` (it is ignored by git) with the real address:

```
NEXT_PUBLIC_APP_URL="https://your-domain.com"
```

Without it, a single-restaurant deployment answers **404 on every page**: it only serves the menu on this hostname, so another domain pointed at the Worker cannot show your menu. QR codes would also point at `http://localhost:3000`. If you change the address (a custom domain, say), update this file and deploy again.

The first time you deploy, your account also needs a workers.dev subdomain: Workers & Pages → Account details → Subdomain → Set up.

## 5. Deploy

```powershell
npm run cf:deploy
```

This builds, strips local secrets, makes sure the D1 cache-tag table exists and uploads the Worker. It prints the `*.workers.dev` address at the end.

`scripts/cf-deploy.ts` is used instead of `opennextjs-cloudflare deploy`. That command first pre-fills the R2 cache through a temporary proxy Worker, and from Windows every one of those uploads timed out. The pre-fill is optional, because the cache fills itself as guests visit.

## 6. Optional: deploy on every push (Workers Builds)

Cloudflare dashboard → Workers & Pages → `qr-restaurant-saas` → Settings → Builds → connect the GitHub repo.

- Build command: `npx opennextjs-cloudflare build && npx tsx scripts/cf-strip-env.ts`
- Deploy command: `npx tsx scripts/cf-deploy.ts`
- Add `NEXT_PUBLIC_APP_URL` under the build's environment variables.

This runs the build on Linux, which avoids the Windows caveat above.

## 7. Your domain

1. Add the domain to Cloudflare (free plan) and switch its nameservers to Cloudflare.
2. **One restaurant:** Worker → Settings → Domains & Routes → Add custom domain.
3. **The platform console:** `admin.your-domain.com` goes to Vercel, not this Worker. Add it as a `CNAME` to Vercel with the proxy off (grey cloud); see `platform-admin/README.md`. Owners sign in only at their own `admin-<slug>` address; there is no shared sign-in.
4. **Every restaurant on its own subdomain:** add a proxied DNS record `*` (for example an `AAAA` record pointing at `100::`), uncomment `"routes"` in `wrangler.jsonc`, set `PLATFORM_DOMAIN` in `"vars"`, then deploy again. The free Universal SSL certificate covers `*.your-domain.com`, which is why `HOST_PATTERN="flat"` (`menu-x.your-domain.com`) is the default.

---

## Trying the Worker locally

`npm run dev` is still the everyday workflow and is unchanged. To run the real Workers build on your machine:

1. Copy `.env` to `.dev.vars`. It is git-ignored, and it is how a local Worker gets its secrets.
2. Point the local Hyperdrive emulation at Neon, then preview:

```powershell
$env:CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = "<your Neon DATABASE_URL>"; npm run cf:preview
```

Then open http://127.0.0.1:8787.

**Don't run `cf:build` or `cf:preview` while `npm run dev` is running in the same folder.** Both use `.next`, and the build will break the running dev server.

---

## Free plan: what to watch

| Limit (Workers Free) | Effect on this app |
|---|---|
| **10 ms CPU per request** | The main risk. Password checks use scrypt (`lib/password.ts`, N=16384), which takes more CPU than that, so **admin logins may fail with "exceeded CPU" on the free plan**. Heavy server-rendered pages can also go over. The fix is Workers Paid ($5/month, 30 s CPU by default), not weaker password hashing. |
| 100,000 requests/day | Static files don't count. Roughly 100k page views and API calls a day. |
| Hyperdrive: 100,000 queries/day | Every rate-limit check is a query, so this runs out before the request limit does. |
| R2: 1M writes / 10M reads per month | Comfortable. |
| D1: 100k rows written/day | One row per `revalidateTag`. Comfortable. |

Limits reset at 00:00 UTC. Check the current numbers at https://developers.cloudflare.com/workers/platform/limits/.
