> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S07-live-quickbooks.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S7 · Live QuickBooks

[Master plan](../README.md) · [All sprints](README.md) · previous: [S6](S06-live-stripe.md) · next: [S8](S08-engine-v1-one-set-of-numbers.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Live QuickBooks: one click connects QuickBooks; 24 months load; edits and deletions made later flow through; totals are checked against QuickBooks' own reports.

## Where it stands (29 Nov 2026)

**Closed 29 Nov** (Arnav: "close s7"). **Done** on Intuit's sandbox keys (Arnav, 27 Nov), in seven chunks: A the QuickBooks library back (#413), B raw → cleaned ledger (#414), C the stores (#415), D Connect and the sync jobs (#416), E the live ledger layout, the tie-out (#417) and the live Connections row with Intuit's button (#418), F the checks and the owner's export reproduced (#419), G Stripe payouts matched to bank deposits (S7.4.5, missed by the chunk list: lesson E31). Sandbox Co is connected to Intuit's sandbox by sign-in and read live: 326 ledger lines over 25 months, every closing balance and line of the owner's export reproduced, 158 checks against QuickBooks' own reports with 0 gaps. Left open (production keys and Intuit's review for the owner, and more): the end of this page.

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
- 29 Nov, chunk E's screen, shown running first (the practice tour's Connections page: the QuickBooks row is still the practice placeholder, no buttons). Arnav, multiple choice: the connected row **"Same as Stripe (Recommended)"** (a green Connected badge, last synced, Refresh now, Disconnect with the same confirm box); before connecting **"Intuit's official button (Recommended)"** (S7.1.5); the line under the table **"Count + match check (Recommended)"** (lines read, and whether they match QuickBooks' own reports, naming any month that doesn't); and **"I'll sign in in the pane (Recommended)"** to see the real page for Sandbox Co.

#### Done after "go"

- **27 Nov, chunk A · the QuickBooks library comes back.** Branch `s7-a-quickbooks-back`. Restored file by file from `parked/s6-s7-connectors` (as in S6 chunk A): `packages/connectors/src/quickbooks/` (OAuth, token manager, client, settings check, first load, reports, change feed, webhook, disconnect), the QuickBooks test fakes, the `./quickbooks` export, `docs/runbooks/quickbooks.md`, and the QuickBooks sections of `docs/architecture/connectors.md` (with their 11 wiring rows). The runbook and the access register now say the sandbox keys are set (Arnav's words above). Local checks green: format, lint (walls clean), typecheck, every unit test (156 in the connectors, up from 96). The local secret scan (E22) needed Docker, which was off; Arnav chose "Push without it" (27 Nov, multiple choice): the restored files are byte-identical to ones GitHub's scan passed on the parked branch (#378), and CI scans again. **Merged 27 Nov: [#413](https://github.com/ARNAV2684/StratiqAI/pull/413), CI green (11 min 40 s).**
- **28 Nov, chunk B · raw → cleaned ledger (S7.4).** Branch `s7-b-cleaned-ledger`. `packages/connectors/src/quickbooks/clean.ts`: accounts with ADR-0044's cash-flow classes and "a bank account to confirm" (an account not typed Bank whose sub-type holds money like one), the General Ledger month by month (one row per posting, as the account's section shows it, QuickBooks' running balance, the order across the whole history, opening-balance entries flagged), the Profit and Loss and Balance Sheet totals (double-check only), customers and vendors (in dollars, Arnav's choice). Look-alikes per ADR-0056 (flagged, still counted) and the "Action required" items for S13. **Checked against the practice company's answer key row for row:** every account, all 933 ledger lines, every report total, every QuickBooks customer and vendor; the planted look-alike found (two $6,000 checks to Brightline Media, 9 days apart) and the 12-day pair (Cedar & Pine Legal) left alone. Found and fixed on the way: a euro ledger line was read as dollars; the ledger parser now reads each line's own currency, and the first load asks Intuit for that column. 10 new tests; 166 in the connectors. **Merged 28 Nov: [#414](https://github.com/ARNAV2684/StratiqAI/pull/414)**, CI green (10 min 59 s); `main` green after chunk A (28f29e9) and after chunk B (e410bd8).
- **28 Nov, chunk C · stores in the database** (S7.1.2, S7.1.3). Branch `s7-c-quickbooks-stores`, draft [#415](https://github.com/ARNAV2684/StratiqAI/pull/415). Migration `quickbooks_connections`: `connections` gets `environment` (sandbox or production) and `refresh_token_expires_at` (the 14-day warning); `connector_locks` with two server-only functions, a lease so one worker at a time refreshes a company's QuickBooks tokens (Intuit swaps the refresh token on every use). pgTAP 0015. First CI run: the database tests, the practice load and the schema lint passed; one browser test failed, unrelated to this change: the practice tour's Boot screen stayed on Boot past its 15 seconds instead of opening the Command Center (it passed on `main`'s last three runs). Re-run once before the migration goes to the cloud; if it fails again, it's treated like the sign-in tests (E28, E29). The re-run passed (12 min 31 s). **Then the cloud:** applied as `20261127192430`, the repo file renamed to match, types regenerated from the cloud (only the new fields and table); advisors: one more deliberate INFO note (`connector_locks` is server-only). Then the adapters in `@stratiq/db/connectors`: `SupabaseKeyedLock` (the lease), `saveQuickBooksConnectionRow` (never the realm ID or a token), and `writeQuickBooksCleanRows` (a re-pulled ledger month replaces its lines; a line gone from QuickBooks is marked deleted, never erased, ADR-0073), with database tests that run in CI only. **Merged 28 Nov: [#415](https://github.com/ARNAV2684/StratiqAI/pull/415)**, CI green (13 min).
- **28 Nov, chunk D · Connect and the sync jobs** (S7.1.1, S7.2.6, S7.3.1–S7.3.4). Branch `s7-d-quickbooks-sync`. "Connect to QuickBooks": `GET /api/connect/quickbooks/start` (owners and admins; a signed, expiring state tied to the browser by an httpOnly cookie) and `/callback` (the state must name the signed-in person's company; tokens and realm go to Vault, the row keeps a fingerprint; the first load starts). `packages/jobs/src/quickbooks/sync.ts`: plan (first load until finished, the full re-check once a month, else the change feed), read, clean, with the database lease guarding token refreshes. Jobs: `quickbooks-sync`, `quickbooks-changed` (Intuit's notifications, at most every two minutes), `quickbooks-nightly` (2 a.m. local, then an engine run for S8). `POST /api/webhooks/quickbooks`. Tests: the sync on the fake QuickBooks with the practice books (a deletion in QuickBooks marks its lines, nothing erased), the connect (wrong browser, wrong company, cancelled), the webhook. Found and fixed on the way: the planner looked for a `settings` cursor the first load never saves (it saves `window`). Not yet done live: the round trip needs the callback registered on the Intuit app and a signed-in owner of a test company. **Merged 28 Nov: [#416](https://github.com/ARNAV2684/StratiqAI/pull/416)**, CI green (18 min 24 s); `main` green after chunk C (7454ebf) and after chunk D (f5735f6).
- **29 Nov, the live connect and first load** (details in Arnav's words above): connected; the first load landed; 21 ledger rows were not read.
- **29 Nov, chunk E (first part) · the unread rows, and the tie-out** (S7.5.1, S7.5.2). Branch `s7-e-ledger-fix-and-tieout`. The cause: Intuit's live report keeps a parent account's own lines in a child section with no header, beside its sub-accounts, and leaves the ID off some sub-account headers; the parser took those sections for headings. Fixed: the header-less section is the account's own lines and total; a sub-account without an ID is found by its full name from the account list; a dated line with an empty amount ("Inventory Adjust", quantity only) is counted apart, not as unreadable. On the live sandbox report: 0 unread rows (was 21), 142 ledger lines (was 133), 50 accounts read (was 45), 8 quantity-only lines labelled, the ledger arithmetic check clean. `tie-out.ts`: each month, the ledger's sums by account type and each bank's month-end balance against QuickBooks' own Profit and Loss and Balance Sheet; a gap raises one High "data check failed" item and changes no number. **Exact on the practice company (25 months) and on the live sandbox (8 checks, 0 gaps).** Every QuickBooks sync now runs it and records the result. Re-run live through the job runner (the first time the jobs ran through Inngest, not a script): sync succeeded, 142 lines, 0 problems, tie-out 0 gaps. Tests: the live layout on made-up numbers (4), the tie-out exact on the practice company and a simulated mismatch (2).
- **29 Nov, chunk E (second part) · the QuickBooks row made live** (S7.6.1, S7.1.5, S7.3.4). Branch `s7-e-quickbooks-row` (built on #417; its PR opens once #417 merges). As Arnav directed: the row works like Stripe's (status chip, last synced, Refresh now, Disconnect with the confirm box "Disconnect QuickBooks?"); before connecting, Intuit's own green "Connect to QuickBooks" button (downloaded with Arnav's OK from Intuit's logo-guidelines page, the medium size, base and hover, unchanged, no scripts inside); once connected the button is hidden and Disconnect takes its place (Intuit's requirement 1.1); a member who isn't an owner or admin sees "An owner or admin can connect it". Under the row: "Last sync: 142 lines from QuickBooks · matches QuickBooks' own reports", or the months that don't match ("Sep 2025 doesn't match QuickBooks' own reports. Treat that month as unconfirmed while we look into it."). Seven states (not connected, reading, refreshing, connected, may be out of date, needs reconnecting, disconnected), a warning 14 days before Intuit's approval runs out, and plain words for what Intuit's page sent back (cancelled, expired link, wrong company). Routes `/api/connections/quickbooks/{status,refresh,disconnect}`; the sync now records the line count and one count per month that differs. Shown running on the practice tour (`/design/app/connections?quickbooks=<state>`, every state, the confirm box); the real page for Sandbox Co waits for Arnav to sign in in the pane. Tests: 13 for the states and the refresh limit, the per-month record, the line count. Local: format, lint, typecheck, unit tests green.
- 29 Nov, **#417 merged** (CI green, 18 min 18 s): the live ledger layout and the tie-out are on `main`.
- 29 Nov, shown on Sandbox Co's real page, Arnav signed in in the pane: QuickBooks Connected, last synced 1:38 am (Sandbox Co's time). Arnav: "I clicked it" (Refresh now): the row went to Refreshing, then Connected, 1:58 am, "Last sync: 142 lines from QuickBooks · matches QuickBooks' own reports." (sync 09:57:38 → 09:58:00 UTC). Stripe's row showed "May be out of date": nothing read since 26 Nov, because the nightly sync only runs while the app and Inngest run on this machine at 2 a.m. The QuickBooks row is up as [#418](https://github.com/ARNAV2684/StratiqAI/pull/418).
- 29 Nov, **#418 merged** (CI green, 10 min 18 s; `main` green after #417 first, E29). Chunk E is done.
- 29 Nov, Arnav: "go ahead with the export check". **Chunk F**, branch `s7-f-checks`. The owner's export is QuickBooks' own demo company, Craig's Design and Landscaping (Transaction Detail by Account, all dates, exported 30 Jul 2026, in the Drive sample data); Intuit's sandbox company is the same demo company. The export reads cleanly: 52 accounts, 335 lines, every running balance and total consistent. Against what we had read live: every closing balance matched to the cent (Checking $1,201.00, Savings $800, A/R $5,281.52, A/P $1,602.67, Undeposited Funds $2,062.52 …), **but we held only November 2026: 142 lines.** The cause: the first load cut its 24-month window at QuickBooks' `CompanyStartDate`, which Intuit set to the sandbox's opening day (29 Nov 2026). Stopped, wrote lesson **E30**, and asked. Arnav, multiple choice: **"Fix and re-read (Recommended)"**. Fixed: the window is always the current month and the 24 before it; tests updated. Sandbox Co's saved first-load window cleared (its 21 `sync_cursors` rows for the first load; the change-feed cursor kept), and the first load re-run through the job runner on the fixed code.

- 29 Nov, **the re-read and the export check, line by line** (`docs/data/qb-export-check.md`). The 25-month re-read finished in 5½ minutes: 326 ledger lines from 20 Jun to 28 Nov 2026 (the export's 18 Feb to 29 Jul, moved by Intuit's sandbox exactly 122 days). Against the export: every closing balance matches (46 accounts with money), all 335 lines accounted for (326 match line for line by type and amount; 8 quantity-only "Inventory Adjust" lines and 1 $0 "Not Specified" payment counted apart), running balances match (15 accounts list same-day lines in another order; every day ends the same). Tie-out: 158 checks over 25 months, 0 gaps. **The owner's Q5 condition is met.** Found and fixed on the way: Intuit's $0 "Not Specified" line (a payment QuickBooks creates to link credits to charges, with no account) was counted as not understood; now counted apart when it is $0. `pnpm qb:sandbox-check` (S7.6.2) run live: PASS. The connector guide (S7.6.4) written in `docs/runbooks/quickbooks.md`. **Chunk F up as [#419](https://github.com/ARNAV2684/StratiqAI/pull/419).**
- 29 Nov, Arnav: "go and finish s7". Checking every block before closing found **S7.4.5 never built** (Stripe payouts ↔ bank deposits, with a match rate): the chunk list A–F never named it. Stopped, wrote lesson **E31**, asked. Arnav, multiple choice: **"Build it now in S7 (Recommended)"**. And on demo step 3 (an edit and a delete made in the QuickBooks sandbox, seen after Refresh now): **"Fake-QuickBooks tests are enough"** (an edit re-pulls its month and a delete marks its lines, both tested on the fake QuickBooks; the live sandbox run waits for a later session).
- 29 Nov, **chunk G · Stripe payouts matched to QuickBooks bank deposits** (S7.4.5). Branch `s7-g-payout-links`. A paid US-dollar payout inside the ledger we hold is matched to a QuickBooks transaction with a bank line for exactly its amount, 1 day before to 5 days after it arrived; a memo naming the payout wins, else the closest date; two equally close are never guessed; each deposit used once. **On the practice books: 26 of 26, without reading the memos, equal to the answer key's links.** Saved to `record_links` after every QuickBooks and Stripe sync, with the match rate recorded (`payouts_matched` of `payouts_matchable`). On Sandbox Co: 0 of 0 (Stripe's practice sandbox has no payouts, S0.5.5). Found on the way, by running the sandbox check twice: **every sync planned a full 25-month re-check** and the nightly change feed never ran, because the finished re-check cleared the record the planner read (lesson **E32**). Fixed: the finished re-check stays recorded, and a first load counts as that month's. Live: "Plan: change-feed", 0 changes, PASS. Tests: 6 for the matching, the plan month by month, a CI-only store test.

#### Left open

**Chunk F merged 29 Nov: [#419](https://github.com/ARNAV2684/StratiqAI/pull/419)** (CI green, 11 min 4 s). **Chunk G merged 29 Nov: [#420](https://github.com/ARNAV2684/StratiqAI/pull/420)** (CI green, 16 min 23 s); `main` green after #418, #419 and #420 (E29; run 46254415464 after #420). **S7 done 29 Nov.** Arnav, 29 Nov: "close  s7". **S7 closed 29 Nov.**

Left for later, each with who or what it waits for:
- **Real companies** (production keys, Intuit's app review, S7.6.3 `OWNER`, S0.2.5): the owner's. Needed by S16. The button, the wording and Disconnect already follow Intuit's rules (runbook).
- **Intuit's webhooks live:** `INTUIT_WEBHOOK_VERIFIER_TOKEN` is empty, so Intuit's change notifications are not yet registered; the route and its signature check are built and tested. The nightly change feed and Refresh now cover changes until then.
- **A live edit and delete in the sandbox** (demo step 3): Arnav chose "Fake-QuickBooks tests are enough" (29 Nov); a later session can make one edit and one delete in the sandbox company and click Refresh now.
- **Faster raw saves:** raw copies are saved one record at a time; a 25-month first load of the demo company took 5½ minutes. Fine for the sandbox; to batch before a real company with years of history.
- **The High items** ("data check failed" per month, S7.5.2; "QuickBooks needs reconnecting", S7.1.3): the descriptors are built and tested (`tieOutItems`, the cleaning items); the item list itself arrives in S13. Until then the Connections row names the month and shows "Needs reconnecting".
- **The onboarding connect step** waits for S4 (#402, parked), as Stripe's does.
- **`parked/s6-s7-connectors`** holds nothing more: it can be retired with Arnav's word.
- **A parallel worktree** (`stratiqai-v1-s8`, branch `s8-a-engine-core`, with a commit setting up the engineering skills) appeared during this session, from outside it. Not touched; noted for Arnav.


### After the close: the data coverage note (3 Dec 2026)

**What was found.** The 3 Dec demo walk found that no live QuickBooks or Stripe sync writes `data_coverage`, the note that says which days a company's books cover. The engine's loader skips any company without one, so Sandbox Co (synced 29–30 Nov) never got an engine run and stayed on "Still reading your books". Only the fixture scripts wrote it (lesson E82).

**Arnav's words.** In the Wave 3 coordinator session, 3 Dec: **"Yes, fix it in a new session"**. In this session, 3 Dec, after the briefing (multiple choice):
- where "books start" comes from: **"First day with an entry (Recommended)"** (Sandbox Co: 20 Jun 2026, so July to November count as its months; not the start of the two years read, which would count 19 empty months as months of zero);
- "up to date as of" when the two sources synced on different days: **"Day before the older sync (Recommended)"** (both sources have read that whole day, in the company's timezone);
- the go, asked on its own: **"Yes, build it now"**.

Later the same night, Arnav's standing words, relayed by the coordinator: "For the remaining, you just select the recommended options, do the flow, and give me the output." Taken as the basis for any further recommended choice tonight. A cloud apply, if one had been needed, would still wait for his own yes. None was needed.

**What was done after "go"** (branch `s7-h-data-coverage`, worktree `stratiqai-v1-cov`, from `fe00864`; the coordinator's file calls for the job and database files):
- `@stratiq/connectors`: `dataCoverage`, the rule. It uses the first stored, not-deleted ledger day, the day before the older connected source's last successful sync (company timezone, unknown counts as UTC), and no note while there are no books, no QuickBooks connection, a source still on its first load, or not one whole day read.
- `@stratiq/db/connectors`: `refreshDataCoverage` reads the facts for one company only and upserts its note; with nothing to say it leaves the note alone.
- Both sync jobs (`quickbooks-sync`, `stripe-data-sync`): a `data-coverage` step after the run is marked succeeded and before the engine-run event. A failed sync never reaches it.
- No migration, no new package, no lockfile change.

**Opened** as [#467](https://github.com/ARNAV2684/StratiqAI/pull/467) on Arnav's own "Yes, open the PR", after `main` (`d89c741`) was merged in with a merge commit. Its first CI run (46993781434) failed only the new database test's setup, fixed in the next commit (lesson below).

**Lessons to add** (for the coordinator to copy into `10`):
- 3 Dec · #467's new CI-only database test inserted two `companies` rows in one call, and only the first named `timezone`. A multi-row insert sends a column one row leaves out as null, not its default, so the second row broke `timezone` NOT NULL (23502). The coverage code never ran. The test can't run on Arnav's laptop, so CI was the first place it ran. **Rule:** every row of one insert names the same columns; in a CI-only test, read each table's NOT NULL columns and check that every row of a multi-row insert names them.

**Merged** as `dad61e2` (pinned to `4160310`; `main`'s CI green, run 46995327061). **Sandbox Co, 3 Dec** (Arnav, asked on its own: **"Yes, re-sync and run it"**): from `dad61e2`, with the paid AI and voice keys blank (E83), one QuickBooks and one Stripe "refresh" sync, both succeeded. The note went to 2026-06-20 → 2026-11-29 after Stripe finished first, then to **2026-06-20 → 2026-12-02** once QuickBooks finished. The engine's two-minute wait gave **one** run: `7d834b6e-b4c6-400b-8fb7-83b9386f8335`, succeeded, as of 2 Dec 2026, 1,004 result rows. Base's projected runway month is January 2027. Servers stopped afterwards.
