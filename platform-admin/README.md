# Platform console

The master admin portal for the restaurant platform: every restaurant, signup
requests from the landing page, and an activity log. A separate Next.js app,
deployed on **Vercel** at **admin.yourdomain.com**.

## How it fits together

```
admin.yourdomain.com  ──►  this app (Vercel)
                              │  reads ─────────────►  Neon (shared database)
                              │  writes, signed ────►  restaurant app /api/internal/platform/*
yourdomain.com        ──►  restaurant app (Cloudflare): landing page, /signup
menu-<slug>.…, admin-<slug>.…  ──►  restaurant app (Cloudflare)
```

- **Reads** (lists, stats, activity) go straight to the shared database.
- **Writes the guest side must notice** (create restaurant, suspend, reactivate,
  set-password link, open dashboard) go to the restaurant app's internal API,
  signed with `PLATFORM_API_SECRET`. That keeps one copy of the setup logic and
  lets the restaurant app clear its caches straight away.
- **Sign-in** uses the same `users` table: only accounts with
  `is_platform_admin = true` get in. The session cookie is this app's own.
- **Open dashboard** asks the restaurant app for a one-minute, single-use link
  that signs you in on that restaurant's own admin address, in a new tab.
- **Migrations** belong to the restaurant app (`npm run db:migrate` there). This
  app has no schema of its own.

## Run locally

```powershell
copy .env.example .env.local   # then fill it in
npm install
npm run dev                    # http://localhost:3200
```

`MAIN_APP_URL` must point at a running restaurant app with the same
`PLATFORM_API_SECRET`.

## Deploy to Vercel

1. In Vercel, **Add New → Project**, import this repository, and set **Root
   Directory** to `platform-admin`. The framework is detected as Next.js.
2. Add the environment variables from `.env.example`:
   `DATABASE_URL` (the Neon pooled URL), `SESSION_SECRET` (new, random),
   `PLATFORM_API_SECRET` (same value as the restaurant app), `MAIN_APP_URL`, and
   optionally `PLATFORM_DOMAIN`.
3. In the restaurant app, set the same secret:
   `npx wrangler secret put PLATFORM_API_SECRET`, then redeploy it.
4. **Domains** in the Vercel project: add `admin.yourdomain.com`.
5. In **Cloudflare DNS**, add `admin` as a `CNAME` to the target Vercel shows
   (usually `cname.vercel-dns.com`), with the proxy **off** (grey cloud). A
   named record wins over the `*` wildcard that sends restaurants to the
   Worker, so only this one name goes to Vercel.

Pick a Vercel region close to the Neon database (Neon is in `us-east-2`; Vercel's
`iad1` is the nearest).
