> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S07-live-quickbooks.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S7 · Live QuickBooks

[Master plan](../README.md) · [All sprints](README.md) · previous: [S6](S06-live-stripe.md) · next: [S8](S08-engine-v1-one-set-of-numbers.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Live QuickBooks: one click connects QuickBooks; 24 months load; edits and deletions made later flow through; totals are checked against QuickBooks' own reports.

## Where it stands (20 Nov 2026)

Early code parked with S6 (`parked/s6-s7-connectors`). Intuit's event format still needs checking on a real sandbox delivery.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S4](S04-onboarding-and-billing.md), [S5](S05-one-shape-for-data.md) |
| **Needs from outside** | The Intuit developer app and sandbox company (S0.2.4); Intuit's production approval for real companies (S0.2.5, needed by S16). |
| **Sprints that need this one** | [S9](S09-dashboard-on-real-numbers.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [S16](S16-first-real-founder.md) |
| **Note** | Same as S6. |

## Background (from Phase 3 · Data in (S5, S6, S7))

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

## The plan: goal, demo, chunks and blocks

**Goal:** one click connects a QuickBooks company. 24 months of history load (or everything, if the company is younger), edits and deletes flow through every night, and the cleaned ledger, accounts and bank balances match QuickBooks' own reports to the cent.

**Done when (demo):**
1. "Connect to QuickBooks" uses Intuit's sign-in page; the founder picks the company and approves; they land back connected.
2. The first load finishes with live progress.
3. Editing and deleting a transaction in the sandbox shows up after "Refresh now", and after the nightly run.
4. Our monthly totals equal QuickBooks' profit and loss and balance sheet reports for every month (tie-out); any gap creates a High "data check failed" item.
5. The sandbox test reproduces the owner's export (his Q5 condition).

**Sections:** §4. **Depends on:** S4, S5, S0.5.2 and S0.5.4. Real (non-sandbox) companies also need Intuit's production approval (S0.2.5 → S16).

### S7.1 · One-click connect (Intuit OAuth)

| ID | Block | Done when |
|---|---|---|
| S7.1.1 | `BE` Start and callback routes with Intuit's OAuth 2.0 (accounting scope, state parameter, `localhost` redirect for the sandbox) | Round trip works |
| S7.1.2 | `BE` `SEC` Store the company ID (realm) and tokens encrypted; refresh the short-lived access token automatically; always save the newest refresh token | Token refresh test passes |
| S7.1.3 | `BE` Warn before a refresh token can expire; on failure, mark the connection broken (High item) and ask the founder to reconnect | Test simulates expiry |
| S7.1.4 | `BE` Disconnect: revoke at Intuit, mark the connection, keep the data marked | Works and is logged |
| S7.1.5 | `FE` Use Intuit's official "Connect to QuickBooks" button and wording | Matches Intuit's brand rules |

### S7.2 · First load

| ID | Block | Done when |
|---|---|---|
| S7.2.1 | `BE` Company info and preferences (accounting basis, currency, fiscal year) → company settings check | Mismatches flagged |
| S7.2.2 | `BE` Chart of accounts, customers, vendors, classes/departments | Stored raw and cleaned |
| S7.2.3 | `BE` Ledger report by month for 24 months (or full history if shorter) → `qb_ledger_lines` | Lines stored with running balances |
| S7.2.4 | `BE` Profit and loss and balance sheet reports by month → `qb_reports` (double-check only) | Totals stored |
| S7.2.5 | `BE` Transaction entities (invoices, payments, sales receipts, credit memos, refunds, bills, bill payments, purchases, deposits, transfers, journal entries, vendor credits) stored raw | Stored, feeding no number unless mapped |
| S7.2.6 | `BE` Resumable steps, pacing within Intuit's throttling limits, progress events | A killed job resumes |

### S7.3 · Keep fresh

| ID | Block | Done when |
|---|---|---|
| S7.3.1 | `BE` Nightly change feed (CDC) since the last sync, including deletions | Edits and deletes picked up |
| S7.3.2 | `BE` Webhook endpoint for Intuit change notifications (verifier token checked) | Notifications queue a targeted sync |
| S7.3.3 | `BE` Any change in a month re-pulls that month's ledger report (owner Q5: "change feed triggers re-pull") | Test proves the month refreshes |
| S7.3.4 | `BE` Monthly full re-check of all 24 months (catches anything missed) | Scheduled |
| S7.3.5 | `BE` "Refresh now" (rate-limited) | Works |

### S7.4 · Cleaned ledger

| ID | Block | Done when |
|---|---|---|
| S7.4.1 | `BE` Ledger lines → canonical rows (account, signed amount, dates, basis, raw link) | Unit tests on fixtures |
| S7.4.2 | `BE` Bank accounts and their balances by month (which accounts count as cash; "bank account to confirm" for unclear ones) | Cash series correct on fixtures |
| S7.4.3 | `BE` Duplicate handling: exact doubles matched by source ID; look-alikes (same party, same amount, within 10 days) counted once and flagged | Tests incl. SaaS North's payments 9 days apart |
| S7.4.4 | `BE` Flags: uncategorised spending, opening-balance entries, non-USD | Tests per flag |
| S7.4.5 | `BE` Links: Stripe invoices ↔ QuickBooks invoices; Stripe payouts ↔ bank deposits | Link rate reported per company |

### S7.5 · Tie-out checks (proof the books match)

| ID | Block | Done when |
|---|---|---|
| S7.5.1 | `TEST` For every month: our ledger totals vs QuickBooks' P&L and balance sheet reports | Exact match on the practice company |
| S7.5.2 | `BE` A mismatch creates a High "data check failed" item with the month and the gap | Test simulates a mismatch |
| S7.5.3 | `TEST` Sandbox test reproduces the owner's export (running balances, full history, totals) | Report in `docs/data/qb-export-check.md` |

### S7.6 · Sync status, errors and approval

| ID | Block | Done when |
|---|---|---|
| S7.6.1 | `BE` Sync log, "Last synced at", broken-connection handling (same pattern as S6.5) | Shown in Connections |
| S7.6.2 | `TEST` Unit tests on recorded fixtures; on-demand sandbox end-to-end script | Green in CI |
| S7.6.3 | `OWNER` Intuit production app review: answer their security questions using the S14 controls; track status | Status in the access register |
| S7.6.4 | `DOC` QuickBooks connector guide: what we read, how often, how edits and deletes work | `docs/runbooks/quickbooks.md` |

## The walk: briefing, Arnav's words, what was done

### S7 · Live QuickBooks — briefing (27 Nov 2026)

Opened on Arnav's words of 27 Nov: "After merging and having a green signal of chunk E and chunk F, start and go for Sprint 7." S6's chunks E (#409) and F (#412) merged, and `main` was green after E (run 46039814356).

#### In one line

A founder connects QuickBooks once, and 24 months of their books land in the tables S5 built, checked to the cent against QuickBooks' own reports.

#### What this sprint delivers

"Connect to QuickBooks" uses Intuit's sign-in page; the founder picks the company and comes back connected. The ledger loads month by month for 24 months, with the chart of accounts, customers and vendors, and the profit and loss and balance sheet reports. Edits and deletions made later flow in through Intuit's change feed every night, on "Refresh now" and by webhook; a changed month is pulled again whole. Our monthly totals are checked against QuickBooks' own reports, and a gap raises a High "data check failed" item. The Connections page shows QuickBooks like Stripe.

#### What already exists

- **Parked** on `parked/s6-s7-connectors` (draft #378), fixed in stabilization: the QuickBooks half of the connector library (23 files). It covers Intuit OAuth with the token manager (refresh, with a lock across workers), the read-only client paced for Intuit's limits, the settings check, the first load (lists, the three reports by month, the transaction records), the change feed and monthly re-check, the webhook check (both of Intuit's formats), disconnect, and a fake QuickBooks for tests. Plus `docs/runbooks/quickbooks.md`.
- **On `main` since S5 and S6:** the cleaned QuickBooks tables (`qb_accounts`, `qb_ledger_lines`, `qb_report_totals`, `counterparties`); the stores (raw, cursors, events, Vault secrets); the job pattern; the Connections page pattern. Also the practice company's raw QuickBooks files with their expected cleaned rows (25 months of ledger, P&L and balance sheet).
- **New since S0:** `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET` are now set in the secrets file (the access register still says "missing").

#### The order (same shape as S6)

| Chunk | What | On screen? |
|---|---|---|
| **A** · The library comes back | The QuickBooks half and its runbook restored from the parked branch (file by file, as in S6 chunk A) | No |
| **B** · Raw → cleaned ledger (S7.4) | The report and list cleaners, checked row for row against the practice company's answer key; cash accounts, duplicates in 10 days, uncategorised spending, opening balances, non-USD | No |
| **C** · Stores and secrets | The token lock on the database; anything else a migration needs (CI first, then the cloud) | No |
| **D** · Connect and jobs | Intuit OAuth start and callback routes (S7.1), first load, nightly change feed, monthly re-check, webhook, "Refresh now" | No (the Intuit page is Intuit's) |
| **E** · Tie-out and Connections (S7.5, S7.6.1) | Our totals against QuickBooks' reports; the QuickBooks row made live | **Yes:** shown running first, Arnav directs |
| **F** · Checks | Fixture tests in CI, the sandbox script, the owner's export check (`docs/data/qb-export-check.md`) | No |

#### What Arnav needs to decide or provide

- Whether the Intuit keys now in the secrets file are a **sandbox** app with a **sandbox company** (needed for the live round trip, S7.1.1, and the export check, S7.5.3). Connecting means signing in to Intuit in a browser: Arnav does that himself.
- Intuit's production review (S0.2.5) stays with the owner; it is needed by S16, not here.

#### Arnav's words

- 27 Nov: "After merging and having a green signal of chunk E and chunk F, start and go for Sprint 7." (His "go" for S7, chunk by chunk.)
- 27 Nov, on the Intuit keys: "Basically, like what we need to do is use the sandbox for the live connect only. Like the keys which we have, use the sandbox for the live connect connection. We can test this. For the testing, we can use this, and after in later version, we will improve." Read as: the keys in the secrets file are Intuit's sandbox (development) keys; the live "Connect to QuickBooks" round trip is built and tested against the sandbox; real companies (production keys, Intuit's review) come in a later version.

- 27 Nov, Arnav, multiple choice (S7 chunk A's local secret scan needed Docker, which was off): **"Push without it"**.
- 27 Nov, Arnav, multiple choice (chunk B: Lisbon Design Studio is a euro vendor in QuickBooks, but the answer key lists every vendor in dollars): **"The answer key: dollars"**. The cleaner stores customers and vendors in the home currency; the answer key stays untouched.

- 28 Nov, Arnav, on a login for the live connect: "check it already has one". One login exists (his StratiqAI staff admin account, no company). Then, multiple choice: **"Yes, owner of Sandbox Co (Recommended)"**. That login also becomes the owner of the test company Sandbox Co. Done 28 Nov in the cloud database: one `memberships` row (owner of Sandbox Co, audit-logged by the trigger), and Sandbox Co's `onboarding_completed_at` set (a test company; S4's onboarding is parked), so the login opens Sandbox Co's app.

- 29 Nov, first live connect attempt: Intuit answered "StratiqAI Test didn't connect". Checked read only in the Intuit portal: our keys belong to the app "StratiqAI Test" (in a workspace shared with Arnav, made 13 Nov), which had only the Playground return address; Arnav's own app "StratiqAI" (made 29 Nov) had ours. Arnav: "dont change anytghing i have done change on both projeects like i have added redirect url to both". The keys stay as they are.

- 29 Nov, after the address was added to both Intuit apps, the live connect worked: Sandbox Co's QuickBooks connection is `connected` (sandbox, by sign-in; tokens and realm in Vault, only the realm's fingerprint on the row; the approval lasts until 10 Mar 2027). The first load succeeded in about 3 minutes (09:27:43 → 09:30:40): 90 accounts (2 banks), 29 customers, 26 vendors, 46 transaction records, the three reports for November; cleaned: 133 ledger lines, 55 counterparties, 9 report totals. QuickBooks' November P&L adds up ($3,232.25 − $405.00 − $1,673.39 = $1,153.86 net income) and the two banks sum to $2,001.00. **A gap:** the ledger parser skipped 21 rows of the live General Ledger: 8 "Inventory Adjust" lines with no amount (quantity only), and 13 rows in a layout the practice files never had. Saving is slow (one raw record at a time, about 20 s per object type), fine for the sandbox, to speed up before a real 24-month company.
- 29 Nov, Arnav: "so check and if everything with s7 is finished and perfectly executed merge and mark s7 finished". Answer: not finished. Left: the 21 skipped rows (read the 13, label the 8), chunk E (the tie-out against QuickBooks' reports and the live QuickBooks row with the Connect button, shown running first) and chunk F (checks, the export check). Chunks A–D are merged on green CI; nothing waits to merge. S7 is not marked finished.

- 29 Nov, Arnav: "go" (fix the 21 unread rows, then chunks E and F).

#### Done after "go"

- **27 Nov, chunk A · the QuickBooks library comes back.** Branch `s7-a-quickbooks-back`. Restored file by file from `parked/s6-s7-connectors` (as in S6 chunk A): `packages/connectors/src/quickbooks/` (OAuth, token manager, client, settings check, first load, reports, change feed, webhook, disconnect), the QuickBooks test fakes, the `./quickbooks` export, `docs/runbooks/quickbooks.md`, and the QuickBooks sections of `docs/architecture/connectors.md` (with their 11 wiring rows). The runbook and the access register now say the sandbox keys are set (Arnav's words above). Local checks green: format, lint (walls clean), typecheck, every unit test (156 in the connectors, up from 96). The local secret scan (E22) needed Docker, which was off; Arnav chose "Push without it" (27 Nov, multiple choice): the restored files are byte-identical to ones GitHub's scan passed on the parked branch (#378), and CI scans again. **Merged 27 Nov: [#413](https://github.com/ARNAV2684/StratiqAI/pull/413), CI green (11 min 40 s).**
- **28 Nov, chunk B · raw → cleaned ledger (S7.4).** Branch `s7-b-cleaned-ledger`. `packages/connectors/src/quickbooks/clean.ts`: accounts with ADR-0044's cash-flow classes and "a bank account to confirm" (an account not typed Bank whose sub-type holds money like one), the General Ledger month by month (one row per posting, as the account's section shows it, QuickBooks' running balance, the order across the whole history, opening-balance entries flagged), the Profit and Loss and Balance Sheet totals (double-check only), customers and vendors (in dollars, Arnav's choice). Look-alikes per ADR-0056 (flagged, still counted) and the "Action required" items for S13. **Checked against the practice company's answer key row for row:** every account, all 933 ledger lines, every report total, every QuickBooks customer and vendor; the planted look-alike found (two $6,000 checks to Brightline Media, 9 days apart) and the 12-day pair (Cedar & Pine Legal) left alone. Found and fixed on the way: a euro ledger line was read as dollars; the ledger parser now reads each line's own currency, and the first load asks Intuit for that column. 10 new tests; 166 in the connectors. **Merged 28 Nov: [#414](https://github.com/ARNAV2684/StratiqAI/pull/414)**, CI green (10 min 59 s); `main` green after chunk A (28f29e9) and after chunk B (e410bd8).
- **28 Nov, chunk C · stores in the database** (S7.1.2, S7.1.3). Branch `s7-c-quickbooks-stores`, draft [#415](https://github.com/ARNAV2684/StratiqAI/pull/415). Migration `quickbooks_connections`: `connections` gets `environment` (sandbox or production) and `refresh_token_expires_at` (the 14-day warning); `connector_locks` with two server-only functions, a lease so one worker at a time refreshes a company's QuickBooks tokens (Intuit swaps the refresh token on every use). pgTAP 0015. First CI run: the database tests, the practice load and the schema lint passed; one browser test failed, unrelated to this change: the practice tour's Boot screen stayed on Boot past its 15 seconds instead of opening the Command Center (it passed on `main`'s last three runs). Re-run once before the migration goes to the cloud; if it fails again, it's treated like the sign-in tests (E28, E29). The re-run passed (12 min 31 s). **Then the cloud:** applied as `20261127192430`, the repo file renamed to match, types regenerated from the cloud (only the new fields and table); advisors: one more deliberate INFO note (`connector_locks` is server-only). Then the adapters in `@stratiq/db/connectors`: `SupabaseKeyedLock` (the lease), `saveQuickBooksConnectionRow` (never the realm ID or a token), and `writeQuickBooksCleanRows` (a re-pulled ledger month replaces its lines; a line gone from QuickBooks is marked deleted, never erased, ADR-0073), with database tests that run in CI only. **Merged 28 Nov: [#415](https://github.com/ARNAV2684/StratiqAI/pull/415)**, CI green (13 min).
- **28 Nov, chunk D · Connect and the sync jobs** (S7.1.1, S7.2.6, S7.3.1–S7.3.4). Branch `s7-d-quickbooks-sync`. "Connect to QuickBooks": `GET /api/connect/quickbooks/start` (owners and admins; a signed, expiring state tied to the browser by an httpOnly cookie) and `/callback` (the state must name the signed-in person's company; tokens and realm go to Vault, the row keeps a fingerprint; the first load starts). `packages/jobs/src/quickbooks/sync.ts`: plan (first load until finished, the full re-check once a month, else the change feed), read, clean, with the database lease guarding token refreshes. Jobs: `quickbooks-sync`, `quickbooks-changed` (Intuit's notifications, at most every two minutes), `quickbooks-nightly` (2 a.m. local, then an engine run for S8). `POST /api/webhooks/quickbooks`. Tests: the sync on the fake QuickBooks with the practice books (a deletion in QuickBooks marks its lines, nothing erased), the connect (wrong browser, wrong company, cancelled), the webhook. Found and fixed on the way: the planner looked for a `settings` cursor the first load never saves (it saves `window`). Not yet done live: the round trip needs the callback registered on the Intuit app and a signed-in owner of a test company. **Merged 28 Nov: [#416](https://github.com/ARNAV2684/StratiqAI/pull/416)**, CI green (18 min 24 s); `main` green after chunk C (7454ebf) and after chunk D (f5735f6).
- **29 Nov, the live connect and first load** (details in Arnav's words above): connected; the first load landed; 21 ledger rows were not read.
- **29 Nov, chunk E (first part) · the unread rows, and the tie-out** (S7.5.1, S7.5.2). Branch `s7-e-ledger-fix-and-tieout`. The cause: Intuit's live report keeps a parent account's own lines in a child section with no header, beside its sub-accounts, and leaves the ID off some sub-account headers; the parser took those sections for headings. Fixed: the header-less section is the account's own lines and total; a sub-account without an ID is found by its full name from the account list; a dated line with an empty amount ("Inventory Adjust", quantity only) is counted apart, not as unreadable. On the live sandbox report: 0 unread rows (was 21), 142 ledger lines (was 133), 50 accounts read (was 45), 8 quantity-only lines labelled, the ledger arithmetic check clean. `tie-out.ts`: each month, the ledger's sums by account type and each bank's month-end balance against QuickBooks' own Profit and Loss and Balance Sheet; a gap raises one High "data check failed" item and changes no number. **Exact on the practice company (25 months) and on the live sandbox (8 checks, 0 gaps).** Every QuickBooks sync now runs it and records the result. Re-run live through the job runner (the first time the jobs ran through Inngest, not a script): sync succeeded, 142 lines, 0 problems, tie-out 0 gaps. Tests: the live layout on made-up numbers (4), the tie-out exact on the practice company and a simulated mismatch (2).

#### Left open
