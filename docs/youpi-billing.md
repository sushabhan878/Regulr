# Regulr owner billing

## Production checkout

Cloudflare serves the Regulr YouPI flow for restaurant owners. The independent staging simulator and optional external merchant API are separate. Guest ordering is unchanged. Apply migrations through 0013. Keep the existing KOTAK_BILLING_KEY, KOTAK_ACCOUNT_SUFFIX, KOTAK_VPA and KOTAK_PAYEE secrets. KOTAK_CHECKOUT=enabled permits new QR sessions.

Install the signed Regulr Live APK over the existing production app. Pair new devices via the protected Payments console. On the phone choose **Enable automatic reporting** once and allow incoming SMS. A persisted Android job requests network time every 15 minutes. New QR issuance pauses when no paired enabled receiver has checked in for 45 minutes. Android can defer jobs, and a recent check-in does not guarantee delivery. Keep the phone online. To pause gracefully, disable new checkout first and let pending payments finish before stopping reporting. Stop clears queued alerts. Revoke a lost device immediately.

The signup form reserves an invoice for 15 minutes. Owners renew under Profile. A monthly plan costs INR 1,499 and lifetime costs INR 19,999 for up to 50 paid places. Each plan has 100 exact totals from list price down to a 99-paise discount. Totals are held out of reuse for 24 hours including abandoned QR codes. New checkout waits if all are occupied. Monthly renewal requires a new payment. Existing restaurant access controls are unchanged.

Only matching incoming Kotak credits for the configured sender and account in those price bands are automatically reported, including unrelated credits in those bands. The device signs the amount, keyed reference digest, device ID and timestamps. It sends no SMS text, sender name or raw reference. A signed credit matching one open amount, device and time window activates the plan as VERIFIED. New restaurant, membership and plan commit together. The customer uses an emailed setup link to choose a password. Resubmitting the same email can recover a missing link.

VERIFIED is an SMS match, not independent bank settlement. Unrelated same-value transfers, stale QR codes, delayed or forged SMS, and reversals can cause incorrect or missing matches. Investigate exceptions against the original bank statement and invoice ID. Never ask a customer to pay twice. Legacy MANUAL_REVIEW claims still use the nine-column Kotak CSV and a matching unbound device proof. RECONCILED records remain distinct.

Run node --import tsx scripts/test-billing.ts, node --import tsx scripts/test-paid-signup.cjs and node --import tsx gateway/test-qr.ts. The database tests use temporary tables and rollback. Setup email is intercepted in the signup test.

## Retired INR 1 test

Signup accepts only monthly and lifetime plans. Historical test invoices and accounts remain available for audit. The Worker no longer sends a test start time, so previously installed observers skip INR 1 uploads. Run the paid signup test with --monthly for monthly billing or without arguments for lifetime billing.

## Alternate external YouPI deployment

1. Use separate staging credentials and a staging database. Apply migration 0011 with `npm run db:migrate`. Run `npx tsx scripts/test-billing.ts` against that database. The test uses transaction-local temporary tables and rolls back.
2. The separate YouPI-PG checkout contains the Node API, portal, observer services, reconciliation and SQLite outbox. Use persistent storage with backups and a single writer. An ordinary OpenNext deployment does not run those processes. Do not deploy the demo store, local Compose port mappings or an ephemeral SQLite disk. A Workers-only gateway still requires a database and background-job port.
3. Configure a dedicated Regulr merchant with an active receiving UPI account, UPI only, distinct merchant API key and signing secret, and a healthy paired observer. Restrict the merchant console to authorized operators. Disable alternative checkout methods. Test a statement import and a restore before taking money.
4. Configure the gateway webhook as `https://regulr.studio/api/webhooks/youpi` and include `https://regulr.studio` in YOUPI_ALLOWED_RETURN_ORIGINS. Use the equivalent staging host for a pilot. Browser returns use /api/billing/return and never grant access.
5. Configure the five YOUPI variables from .env.example on the restaurant Worker with `npx wrangler secret put NAME` using the intended environment. Use dedicated HTTPS origins with no trailing slash. No gateway secret belongs in platform-admin or a NEXT_PUBLIC variable. Deploy the main app with its existing Cloudflare pipeline and the independent platform-admin project through its Vercel pipeline.
6. Test owner login, rejection of staff, a failed attempt and a successful UPI payment. Verify observer success leaves the invoice unpaid. Import the matching statement in YouPI. Confirm one RECONCILED delivery changes the plan once, including after retry and reload. Verify the console and owner see the same payment ID.

## External gateway operations

Only a valid timestamped V2 signature, merchant-specific key, echoed merchant metadata, bound invoice/payment pair and exact INR amount can settle an invoice. YouPI reuses its original timestamp for retries. Deliveries older than 24 hours need investigation and controlled redelivery. Reconcile in YouPI, never by editing the Regulr invoice.

Fifty numbered lifetime places are protected by a unique index. Reservations without a payment ID expire after 15 minutes. Bound checkout sessions hold a place until YouPI reports a terminal outcome. Investigate abandoned sessions in YouPI and verify cancellation before releasing a place. The landing page distinguishes reserved places from 50 confirmed sales.

To pause new checkout while continuing to receive notifications, remove YOUPI_API_KEY only. Retain the merchant ID and signing secret for outstanding deliveries. Refunds and reversals need operator handling.

## Historical pilot and hosted simulation, 19 December 2026

The independent Worker `regulr-youpi-staging` runs at https://regulr-youpi-staging.sushabhanmajumder878.workers.dev. Its root deliberately returns 404. It implements the Regulr subset of the YouPI API with Neon HTTP and a separate login restricted to the `youpi_stage` schema in the existing Neon database. This is a simulator. Never put its credentials or URL into the production app.

Run `node gateway/test.mjs` from the project root to exercise the deployed Worker. It writes synthetic records only and prints a test checkout link. The test uses the ignored gateway/.dev.vars.json. Keep this file private. The provision script is for a fresh database only. It creates the role, schema and credentials once. To deploy code changes from the gateway directory use `../node_modules/.bin/wrangler.cmd deploy --config wrangler.json`. Existing secrets are retained. Do not deploy the root Wrangler configuration for a staging gateway change.

- POST /api/v1/payments accepts the two flat INR amounts with the merchant headers, matching invoice idempotency key, metadata and exact Regulr return URL. Checkout links expose only the simulated plan, amount and status.
- POST /stage/observation and /stage/statement require different keys. The synthetic evidence includes a payment ID, receiving account, amount in paise and twelve-digit reference. No real bank data belongs here.
- The outbox trigger records changes within each payment transaction. Background delivery starts after accepted observations and statements. A Cloudflare cron at minute 17 of every hour retries due events and sweeps expired sessions. Checkout displays expiration after five minutes even before the sweep. The private service binding RECEIVER targets regulr-receiver-staging. It verifies the V2 signature and matches order, merchant, amount and payment ID before recording a unique receipt. No subscription is issued. Only new deliveries use this receiver. Older staging entries marked delivered by local verification have no remote receipts.
- The private receiver uses a second restricted database role. Run pilot.mjs only once after provision.mjs on a fresh environment. Deploy receiver.json with .dev.vars.receiver.json before deploying wrangler.json with .dev.vars.json. Both files are private. Never use them in a production deployment.

### Device and statement pilot

Use a test device or emulator with synthetic messages only. Do not connect a personal SMS inbox to this staging service. The Android client can submit message contents over the network. No hardware has been enrolled by the automated tests.

1. The operator requests POST /stage/enroll with X-Stage-Key set to the staging statement credential. Encode the returned JSON as a QR privately. The token expires after five minutes and permits one pairing via /api/v1/pollers/android/pair. Revoke the resulting device via authenticated POST /stage/revoke with a deviceId JSON field.
2. The APK signs SMS as HMAC-SHA256 over the original JSON followed by a colon and the millisecond timestamp. Only REGULR-TEST messages in the synthetic format in gateway/test.mjs are accepted. Heartbeat is unsigned and cannot confirm payments. The deployed test uses a simulated device with the APK request format.
3. POST /stage/statement.csv accepts text/csv and the statement credential. It expects unquoted normalized credits with header account,reference,credit_inr and rows such as regulr-simulation,123456789012,1499.00. Up to 500 rows per upload. Duplicate references reject the entire file. Unmatched rows and repeated imports never grant credit.
4. Run npx tsx gateway/test-qr.ts locally for payment URI and SVG checks. The visible staging QR encodes a test page URL only. The separate UPI helper is deliberately disconnected until merchant details are verified.

Before a live pilot, replace synthetic inputs with a verified bank-specific parser, bind receiving accounts, handle ambiguous credits and delayed statements, isolate live secrets and remove every staging endpoint. Verify physical device delivery, bank records and the Regulr invoice receiver before enabling payments.

### Kotak statement layout in staging

The staging CSV endpoint also accepts the nine columns shown in the Kotak screenshot. Use synthetic fixtures only. Keep both Dr / Cr columns in their original order. The first belongs to Amount and the last to Balance. The parser ignores debit rows. For UPI/payer/bank/RRN/note it reads the 12-digit fourth field in Description. Chq /Ref No. is a separate bank ID and is never substituted for the RRN. Amounts can be whole rupees or have two decimal places. Unsupported formats and conflicting 12-digit numbers in Description count toward review. Duplicate candidate references reject the batch. Run `npx tsx gateway/test-statement.ts` and `node gateway/test.mjs` to exercise the mapping.

The sample statement credit and the earlier alert concern different transactions. Verify a matching alert and statement pair during the pilot. Production needs independent account identification because the nine columns do not identify the receiving account. A review count does not store the original bank data.

### Android transport check

The separate studio.regulr.pilot application compiles the supplied YouPI ApiClient with a single test activity. It requires INTERNET only. It cannot access the SMS inbox and does not test the Android SMS broadcast receiver. It uses short-lived staging credentials, sends a synthetic credit and removes local pairing after the run. The test runner revokes the test device server-side.

From the workspace root on the configured Windows development machine, build with `./gateway/android/build.ps1`. Use a dedicated disposable emulator or a consenting test phone. Do not wipe an existing emulator. For a single authorized USB test phone, install with `adb -d install gateway/android/build/pilot.apk` and run `node gateway/android/run.mjs -d`. Use -e for a single test emulator. Verify the command reports delivery, reconciliation and revocation. Remove the temporary app when finished. The script creates a new test-only signing key on each build.

### Regulr Kotak paired observer

The persistent observer is studio.regulr.kotak. Its Android signing key and Windows-protected password are stored under the current user's LocalAppData/RegulrKotak folder. Keep that key for updates. The app requests RECEIVE_SMS and INTERNET. The receiver runs a 15-minute check for new Kotak credit messages and stops after the first match. It recognizes the configured account suffix and ₹1, ₹1,499 and ₹19,999. It retains the amount, time, last four digits and a keyed digest locally. The separate Share action requires confirmation. SMS text, account digits, sender name and full reference are never sent by this observer. Stop and clear removes local alert data. It does not revoke pairing.

For a new staging deployment apply gateway/credits.sql after pilot.sql. Use gateway/android/kotak/build.ps1 to build the APK. Run gateway/android/kotak/show-code.ps1 locally to issue a single-use 5-minute code, then enter it on the phone. Pairing sends a synthetic test. Keep the code private. Revoke a lost device with POST /stage/revoke and its deviceId using the statement credential. Revoke an old pairing before replacing it. Signing keys live in Android Keystore. Do not use the staging app as a live settlement authority.

POST /stage/credit accepts a device signature over the exact body and timestamp. A replay cannot duplicate the protected reference. The scheduled cleanup removes observations older than 24 hours on the next hourly run. The one-rupee check never grants a plan. Staging checkout fixtures must set metadata.proofMode to test for synthetic observations. The kotak mode is reserved for a controlled pilot. The operator-only /stage/match requires a device ID, session ID, independently supplied payer reference and simulated flag. The server checks the exact reference, amount, mode, active time window and device. The statement importer must still confirm the corresponding bank record. No real statement should be uploaded to staging. Production pairing, independent receiving account verification and an authenticated payer reference collection flow remain separate rollout tasks.

The physical phone pairing check confirms transport. Run node gateway/test.mjs separately to verify the protected reference, wrong claim rejection, duplicate handling, statement matching and receipt delivery. Staging receipts are isolated from production invoices. The local dashboard changes refresh visible console payments and owner pages with pending attempts every 30 seconds.

### Read-only verification for a ₹1 credit

Run `node --import tsx scripts/check-kotak-pilot.ts` to see active observer and one-rupee alert counts. With `--csv`, pipe one Kotak header and one redacted credit row into stdin. Preserve the transaction date and time, bank code, 12-digit reference, amount and transaction direction. The check uses the private live key locally, never prints the reference, and runs in a read-only database transaction. It only accepts a proof shared within 20 minutes of the bank timestamp by an already paired, currently active device. This checks a reference match, not the authenticity of an uploaded screenshot. It cannot activate a plan or verify the earlier offline-only transfer.
