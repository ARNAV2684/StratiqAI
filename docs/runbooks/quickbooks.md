# Runbook · QuickBooks (reading a client's QuickBooks Online)

Back to the [runbooks index](README.md) · design: [connectors](../architecture/connectors.md) · spike: [S0.5.2 and S0.5.4](../decisions/spikes/S0.5.2-and-S0.5.4-quickbooks.md).

**Status (29 Nov 2026, S7):** live against Intuit's **sandbox**. The sandbox (development) keys are in `..\.secrets\local.env` (`INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET`). The test company Sandbox Co is connected by sign-in, read in full, and checked against QuickBooks' own reports and against the owner's export ([qb-export-check](../data/qb-export-check.md)). Arnav, 27 Nov: real companies (production keys and Intuit's review, S0.2.5) come in a later version. Connecting means signing in to Intuit in a browser, which Arnav does himself.

**Real companies (17 Dec 2026, [ADR-0108](../decisions/ADR-0108-quickbooks-two-key-pairs.md)):** the code takes both of the Intuit app's key pairs side by side. The development keys keep reaching only Intuit's sandbox companies; the production keys reach real QuickBooks companies, only while `INTUIT_ALLOW_PRODUCTION=true`. Each connection remembers which pair made it, and every later call for it uses the same pair. The production keys themselves come from Intuit once it approves the app questionnaire ([intuit-production-review](intuit-production-review.md)).

## What we read, how often, and how edits and deletes reach us (S7.6.4)

Everything is read-only: StratiqAI never writes to QuickBooks.

**What we read**

| What                                                                                                                                                                  | Why                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Company settings (CompanyInfo, Preferences)                                                                                                                           | The home currency, the accounting basis and the timezone. A setting that differs from what we expect is flagged, and the load still runs |
| Lists: accounts, customers, vendors, classes, departments                                                                                                             | Names and account types for the cleaned ledger                                                                                           |
| Transaction records: invoices, payments, sales receipts, credit memos, refunds, bills, bill payments, purchases, deposits, transfers, journal entries, vendor credits | Stored raw. They feed no number unless the metric source map says so                                                                     |
| The General Ledger report, month by month                                                                                                                             | **The source of every number.** One row per posting, with QuickBooks' own running balance                                                |
| The Profit and Loss and Balance Sheet reports, month by month                                                                                                         | A double-check only (the tie-out). They never feed a number                                                                              |

**How often**

- **First load:** the current month and the 24 before it, always. QuickBooks' "company start date" never shortens it (lesson E30): books moved in from elsewhere, and Intuit's sandbox, hold history from before that date. A younger company's earlier months just come back empty. A load that stops part-way resumes where it stopped and reads the same months.
- **Every night at 2 a.m. in the company's timezone:** the change feed (Intuit's CDC, everything changed since the last read), then the touched months' reports again, then the cleaned ledger and the tie-out. **The current and the previous month are read again every time** (24 Dec 2026): Intuit's feed doesn't report payroll or credit card payments, so without this they waited for the monthly re-check. That is at most 6 extra reads a sync, and nothing new is stored when nothing changed.
- **When Intuit notifies us** (webhook): the same change feed, at most once every two minutes per company, without the two extra months. These syncs don't use up the company's "Refresh now" limit.
- **Refresh now** on the Connections page: the same as every night, at most once every 5 minutes and 12 times a day per company, never while a sync runs.
- **Once a month:** a full re-check of every stored month, which catches anything the change feed missed, such as payroll or a card payment dated more than a month back. A change-feed gap longer than Intuit's 30 days also asks for it.

**Edits and deletes**

- An edited transaction: its month's ledger is pulled again and **replaces that month whole** (ADR-0073). If the edit moved it to another month, both months are pulled.
- A deleted transaction: its month is pulled again; its lines are **marked deleted, never erased**, so an engine run that used them can still be traced.
- An edit we can't place in a month (an account renamed, a record deleted before we stored it): every stored month is pulled again.
- The raw copy of each record keeps every version; the cleaned tables always show the latest.

**Another QuickBooks company (QB-B, 17 Dec 2026)**

A company can reconnect to a different QuickBooks company (realm), for example moving from an Intuit sandbox company to its real books. Every sync starts by comparing the connected realm's fingerprint with the one its stored data came from (`sync_cursors`, job `realm`). When they differ:

1. every stored QuickBooks copy gets a new version **marked deleted** (the old versions stay);
2. every cleaned QuickBooks row (accounts, ledger lines, report totals, QuickBooks customers and vendors) is **marked deleted**; Stripe's rows are untouched;
3. the first-load, full-recheck and change-feed cursors are cleared, so this sync is a **full first load** of the new company (25 months);
4. the new fingerprint is saved last, so a sync that stops part-way does it all again.

The cleaner leaves out reports marked deleted, and the engine, the coverage note and the payout matching already skip rows marked deleted, so nothing of the old company reaches the numbers. The sync run's counts show `realm_switched: 1` and how many copies were retired. A connection made before this check is remembered as it is on its first sync (its data came from the company it is connected to now). Code: `packages/jobs/src/quickbooks/realm.ts`; before it (parked 5 Dec), a switch ran only the change feed and the cursors had to be cleared by hand.

**The checks after every sync**

- **Tie-out (S7.5):** each month, the ledger's sums by account type (income, cost of goods sold, expenses, other income, other expenses, net income) and each bank's month-end balance, against QuickBooks' own reports. Every difference must be zero cents. A gap raises one High "data check failed" item per month and changes no number. The Connections page names the month.
- **Quantity-only lines** (an "Inventory Adjust" with no amount) and **$0 lines with no account** (QuickBooks' "Not Specified", a payment it creates to link credits to charges) are counted apart, not treated as unreadable.
- **Stripe payouts matched to bank deposits (S7.4.5):** after every sync of either source, each Stripe payout is matched to the QuickBooks deposit it became (same amount on a bank account, from 1 day before to 5 days after it arrived; never guessed between two), so the same money is never counted twice. The sync records the match rate (`payouts_matched` of `payouts_matchable`).
- **Long reads are split** (23 Dec 2026). The host stops any one job step at 300 seconds. A first load or re-check ends its step after about 2 minutes and the next step goes on from the saved cursor (`read-first-load`, `read-first-load-part-2` …; `packages/jobs/src/parts.ts`). Records are saved up to 100 at a time.
- **The monthly re-check** runs once per calendar month; a first load counts as that month's. Every other sync is the change feed (lesson E32), plus the last two months unless Intuit's webhook started it.

## The sandbox check, on demand (S7.6.2)

`pnpm qb:sandbox-check` reads Intuit's sandbox company into the test company Sandbox Co, cleans it and runs the tie-out, in one process (the same steps as the `quickbooks-sync` job, no job runner needed). It prints counts and month names only and ends `PASS` or `FAIL` (exit 1 when anything can't be read or cleaned, or any total differs). It always uses the development keys (whatever `INTUIT_ENVIRONMENT` says) and refuses a production connection and any company not marked as a test company. Sandbox Co must be connected first (Connections → Connect to QuickBooks, signed in as its owner). The unit tests on the recorded practice books run in CI on every pull request; this check needs Intuit, so it runs on demand only.

## The live round trip: a real QuickBooks company (QB-D)

The first real company, end to end, before any founder connects one. Do it after the Intuit steps in [intuit-production-review.md](intuit-production-review.md) sections 0–3: production keys set, `INTUIT_ALLOW_PRODUCTION=true`, the HTTPS address in both key sets' redirect lists.

**Which company:** a QuickBooks Online company **of our own** (a 30-day trial, or the owner's own books with his OK). Never a customer's books for this test.

1. Open `/health` on the deployed app: "QuickBooks real companies" reads **on: production keys set**.
2. Make (or pick) a test company in the app. On **Connections**, press **Connect to QuickBooks**. If `INTUIT_ENVIRONMENT` is not `production`, use `<APP_URL>/api/connect/quickbooks/start?environment=production`.
3. Sign in to Intuit, pick the real company, press **Connect**. You land back on Connections with "Connected".
4. Wait for the first load (25 months; a few minutes for a small company). The Connections page shows the last sync.
5. Run the report card from this repo (read-only: no Intuit call, no write, no key printed):

   ```powershell
   pnpm qb:live-check "<company name>"
   ```

   Every line reads `ok`: connected, a real company (production keys), first load finished, the latest sync succeeded, every month matches QuickBooks' own reports, every record read, the coverage note written, the numbers recalculated after the sync, the sign-in approval's days left, and this month's Intuit calls against the 500,000 allowance. `warn` lines need a look; any `FAIL` stops the test.

6. Open the **Dashboard**: cash, burn and runway match what the company's QuickBooks shows for the last complete month.
7. Change one thing in QuickBooks (edit an expense's amount), press **Refresh now**, and run step 5 again: still all `ok`, and the dashboard follows.
8. **Disconnect inside QuickBooks** (Apps → Manage → Disconnect): Intuit sends you to `<APP_URL>/connections`. Press **Refresh now**: Intuit refuses the old sign-in, so the connection shows as broken with a reconnect button (the sync run records why), and later syncs are skipped until you reconnect.
9. Reconnect, then **Disconnect** from the app's Connections page: Intuit's own app list no longer shows StratiqAI.
10. Write the date, the company (by name only, never its numbers) and the result in `docs/sprints/PROGRESS.md`.

To stop reading every real company at once: `INTUIT_ALLOW_PRODUCTION` to anything but `true` (sandbox companies keep working).

## Settings

| Variable                                             | What it is                                                                                                                                                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INTUIT_CLIENT_ID`, `INTUIT_CLIENT_SECRET`           | The Intuit app's development keys: Intuit's sandbox companies only                                                                                                                                                                                     |
| `INTUIT_WEBHOOK_VERIFIER_TOKEN`                      | The verifier token from the development keys' Webhooks page                                                                                                                                                                                            |
| `INTUIT_ALLOW_PRODUCTION`                            | `true` to connect and read real QuickBooks companies. Anything else: off. Turning it off stops every real company's sync at once; disconnecting still works                                                                                            |
| `INTUIT_PROD_CLIENT_ID`, `INTUIT_PROD_CLIENT_SECRET` | The production keys, shown on the Intuit app once the questionnaire is approved. Never the same as the development keys (the app refuses to start)                                                                                                     |
| `INTUIT_PROD_WEBHOOK_VERIFIER_TOKEN`                 | The verifier token from the production keys' Webhooks page                                                                                                                                                                                             |
| `INTUIT_ENVIRONMENT`                                 | Where "Connect to QuickBooks" goes: empty or `sandbox` = an Intuit sandbox company; `production` = a real company (needs the switch and the keys). `/api/connect/quickbooks/start?environment=sandbox` or `=production` picks one for a single connect |

**Production needs HTTPS.** Intuit takes only `https://` redirect addresses for production keys, so real companies stay off while `APP_URL` is not HTTPS. The redirect to register under the production keys is `<APP_URL>/api/connect/quickbooks/callback`.

**Counting Intuit calls.** Every read we make is one of Intuit's metered "CorePlus" calls; the free Builder tier allows 500,000 a month and blocks calls above that. Each sync saves its count as `intuit_calls` in `sync_runs.counts`, so a month's total is one query over `sync_runs`.

Tokens and the company ID (Intuit calls it the realm ID) are stored only in the secret store. They never appear in a log, a URL we build, or a table.

## Connecting (S7.1)

1. The founder clicks **Connect to QuickBooks**.
2. We send them to Intuit's sign-in page with the scope `com.intuit.quickbooks.accounting` and a signed `state` that expires after 10 minutes.
3. They pick the company and approve. Intuit sends them back with `code`, `state` and `realmId`.
4. We check the `state`, swap the code for tokens, and store the tokens and realm ID in the secret store.

### Tokens

- The **access token** lasts about an hour. The token manager refreshes it five minutes early, by itself.
- The **refresh token** changes over time. Every refresh returns one; **we always save the newest before using the new access token**. Using an old refresh token later would break the connection.
- A refresh token that is never used expires after about 100 days. The nightly sync uses it every day, so this only happens if syncs have been failing. We warn 14 days ahead (a Medium item, "Your QuickBooks connection is about to expire").
- If Intuit rejects the refresh token (the founder disconnected us in QuickBooks, or it expired), the connection is marked **broken**: a High item "QuickBooks needs to be reconnected" appears, the dashboard shows "may be out of date", and the last good data stays.
- An Intuit outage is not "broken". The sync fails, is retried, and the tokens are left alone.

### The button and the wording (Intuit's rules, S7.1.5)

Intuit reviews this before it lets real companies connect. Built 29 Nov 2026 (the Connections page's QuickBooks row) from Intuit's own button files (`apps/app/public/intuit/`, the green medium button, base and hover, from Intuit's logo-guidelines page). Intuit's rules:

- Use Intuit's own **"Connect to QuickBooks"** button image, unchanged: no recolouring, resizing out of proportion, or re-drawing.
- The words are exactly "Connect to QuickBooks". Not "Sign in with", not "Link", not "QBO".
- Write the product name as **QuickBooks** or **QuickBooks Online**, never "Quickbooks" or "QB", and do not use Intuit's logo as our own.
- Once connected, the button is hidden and a **Disconnect** link takes its place (Intuit's technical requirement 1.1). Intuit asks for a launch URL and a disconnect URL on the app's settings page.
- Use the green button where it has enough contrast; keep its size and aspect ratio as supplied.

### Disconnecting

`disconnectQuickBooks` revokes the refresh token at Intuit, deletes the stored tokens and marks the connection disconnected. The data stays, marked. If Intuit cannot be reached, our side still disconnects.

## Webhooks

Intuit signs each webhook: HMAC-SHA256 of the raw body with the verifier token, base64, in the `intuit-signature` header. `verifyIntuitWebhookSignature` checks it in constant time, on the raw body, before anything is parsed. A webhook only says which records changed; it queues a sync for that company, and the nightly run catches anything a webhook missed.

## Connecting the Intuit sandbox (S7 chunk D)

The sandbox keys are set (27 Nov 2026). The routes are built: `GET /api/connect/quickbooks/start` (owners and admins), `GET /api/connect/quickbooks/callback`, and `POST /api/webhooks/quickbooks`. The `state` is signed with `OAUTH_STATE_SECRET`, or with a secret derived from `SUPABASE_SECRET_KEY` when that is empty, and is tied to the browser by an httpOnly cookie. After a good callback the first load starts as the `quickbooks-sync` job; the nightly job (`quickbooks-nightly`, 2 a.m. in the company's timezone) and Intuit's notifications (`quickbooks-changed`, at most every two minutes) keep it fresh, with the full re-check once a month.

Still needed for the live round trip: the redirect registered on the Intuit app (step 2), a signed-in owner or admin of a test company in the app, and the job runner running (`pnpm dev` starts it).

1. Create an Intuit developer account under the company email and an app with the **Accounting** scope.
2. On the app's development keys, add the redirect `http://localhost:3000/api/connect/quickbooks/callback`.
3. Put the development client ID and secret into `..\.secrets\local.env` as `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET`; run `pnpm setup:env`.
4. Create a US sandbox company.
5. Start the app, click "Connect to QuickBooks", sign in, pick the sandbox company, approve.
6. Check: you land back connected; the `connections` row has a `token_ref` and no token or realm ID; the app log holds no token, code or realm ID.
7. Wait an hour (or shorten the stored expiry) and confirm a sync still works: that is the automatic refresh, and the stored refresh token should have changed.
8. In QuickBooks, disconnect the app. Run a sync: the connection must turn "broken" with a High item, and reconnecting must fix it.
