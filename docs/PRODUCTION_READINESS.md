# Regulr production readiness

The restaurant app includes the guest menu and checkout, order board, offers, games, customer directory, table QR codes, and website builder. The separate platform console manages accounts, signups and restaurant status. This review covered their code, dependency locks, database migrations and deployment configuration. The local integration test uses synthetic restaurants and a disposable PostgreSQL database.

The dependency locks now use patched Terser and PostCSS versions. [Terser advisory](https://github.com/advisories/GHSA-6jpm-p5cq-9q44) · [PostCSS advisory](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp)

## Release checks

1. Confirm the target database has a tracked migration baseline. Apply `npm run db:migrate` in staging before the application rollout, then confirm an existing outlet can view historical orders, take a new QR order, and progress it to Served. The schema changes add checkout keys, widen customer spend totals, and preserve financial records when a guest is erased.
2. Verify delivery through the real Resend sender for guest codes, bills, owner setup and staff recovery. Monitor bounces and failed sends. The status endpoint can confirm configuration and database readiness. A successful status check does not confirm inbox delivery.
3. Exercise the Worker and console on staging with at least two outlets. Verify QR scan and retry on a phone, staff access, menu and offer changes, website draft recovery and publishing, platform suspension, custom-domain DNS and TLS, and a dinner-rush order load. Run a PostgreSQL restore drill and agree on how long a venue can operate during an outage.
4. Run the CI quality workflow for both deployables and require it before merging. To run the HTTP regressions locally, create a disposable local database named `regulr_test` and set `REGULR_TEST_DATABASE_URL` to its connection string. `npm run test:integration` applies migrations and uses the development email provider.

## Engineering priorities

| Priority | Finding | Next change |
| --- | --- | --- |
| Before a paid launch | Payment and billing state are absent. The pricing page advertises plans, while signup immediately creates an outlet. | Choose a provider and decide entitlement per location, trial duration, invoice handling, renewals, grace periods and cancellation. Drive billing state with verified, retryable webhook processing and show it in the console. |
| Before a paid launch | Password-only operator access covers every restaurant. Existing staff invitations still use starting passwords shared by an owner. | Add operator MFA and an audited recovery flow. Replace starting passwords with verified email invitations and record privileged activity such as support dashboard access, exports and team changes. |
| Before a paid launch | Guest verification proves mailbox access. Older phone-based accounts may lack a verified email, and checkout currently accepts Indian phone numbers. | Define a support recovery process for legacy accounts. Decide whether email is the long-term guest identity and whether international numbers are needed for the target customers. |
| Before a paid launch | Transactional messages lack a durable queue and delivery history. OTP and rate-limit cleanup depends on traffic. | Move slow provider calls to a retryable outbox where appropriate, add scheduled maintenance, and alert on checkout errors, late acknowledgements, queue backlog and delivery failures. |
| Pilot | The sales dashboard excludes cancellations, while customer visit and spend totals are incremented when an order is placed. Order amounts use the restaurant's current currency when rendered later. | Define the accounting point for an order, reconcile historical customer metrics, snapshot order currency and tax, and report placed, served, cancelled and paid orders distinctly. |
| Pilot | Customer exports include personal data. The erasure flow removes the profile and order notes, but backup retention, processor records and past consent flags need an operational policy. | Define retention, verification and deletion handling with the restaurant and its advisers. Capture a separate, auditable opt-in before launching campaigns. Treat existing flags as unverified for campaign eligibility. |
| Pilot | The board polls for orders. A venue may miss an order while a tab sleeps or the connection drops. | Add a reliable kitchen acknowledgement and a missed-order alert. Test an offline fallback with staff before adding POS, printing or inventory integrations. |
| Growth | Large customer lists and exports are bounded or loaded into memory. Hosting, local day boundaries and operating preferences are shared at deployment level in parts of the product. | Add paginated customer views, asynchronous exports where needed, and per-outlet timezone settings. Budget database and delivery costs per active outlet. |

## SaaS product roadmap

**Prove the first service.** Pilot the flow with three to five restaurants. Give each owner an onboarding checklist for menu import, a test order, QR printing and staff handover. Track time to first table scan and first served order, along with order failures during service. A restaurant can judge the product by whether a shift can run on it.

**Turn pricing into a repeatable sale.** Define what each tier includes, who pays for each outlet, and what support is included. Show owners how many scans became orders, how many guests returned and which offers were redeemed. Pair those numbers with a clear support contact and a renewal process.

**Invest where venues show demand.** Assess multi-outlet controls, kitchen printers and POS integrations after pilot venues have used the core workflow. Introduce marketing campaigns when consent, unsubscribe and delivery reporting are ready. Measure activation, active outlets, churn and support volume by cohort.
