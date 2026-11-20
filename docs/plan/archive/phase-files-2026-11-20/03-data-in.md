> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/03-data-in.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 3 · Data in (S5, S6, S7)

Back to the [master plan](README.md).

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

---

## S5 · One shape for data

**Goal:** the canonical schema, the raw store and the metric source map are agreed and in the repo. The practice company exists, and its numbers are signed off as the answer key, so the engine and AI lanes can start on fixtures before the live connectors are ready.

**Done when (demo):**
1. All migrations apply. The data dictionary explains every table and field in plain English.
2. The Metric Source Map in the repo matches the questionnaire answers, and every open map item has a decision (DEC-20).
3. The practice company's 24 months of QuickBooks and Stripe data exist (sandbox, or fixtures where the sandbox can't hold history).
4. The owner has signed the answer key, or a date for his sign-off is agreed.
5. Fixture files load into a local database with one command.

**Sections:** §4 and §5 together; the main session decides. **Depends on:** S0 spikes (S0.5.2–S0.5.4).

### S5.1 · Close the data decisions

| ID | Block | Done when |
|---|---|---|
| S5.1.1 | `DEC` Bring the Metric Source Map in line with the questionnaire answers on the seven points decided 14 Nov (MRR, forecast start, caps, burns, projected runway, scenario inputs, sandbox test as the gate) | Repo map updated; ADR |
| S5.1.2 | `DEC` `OWNER` Close map decisions D4, D5, D8, D9 | ADR per decision |
| S5.1.3 | `DEC` `OWNER` In or out of V1: estimated cash today, cash-out date, 30-day burn window, revenue and cost driver drill-down, Stripe collections/refunds/fees, P&L and balance-sheet tie-out checks | ADR with the list |
| S5.1.4 | `DEC` Growth formula when history is shorter than 6 months (runway is still shown, with a lower-confidence warning, per L14) | ADR + worked example |
| S5.1.5 | `DEC` CSV upload fallback in V1 (DEC-18: recommended no) | ADR |

### S5.2 · Canonical schema

Every cleaned row carries: `company_id`, source (`quickbooks` / `stripe`), source ID, currency, the relevant dates (transaction, posted, service period), basis (cash / accrual), a link to its raw record, a version, and `deleted_at` (deletes are marked, never erased).

| ID | Block | Done when |
|---|---|---|
| S5.2.1 | `DB` `connections` (one per company and source: status, scopes, external account ID, token reference, connected by, last synced) and `sync_runs` (start, end, counts, errors) | Migration + types |
| S5.2.2 | `DB` `raw_records`: append-only, exact copy of every API object as received (source, object type, source ID, payload, hash, sync run, received at, version) | Migration; a unique key stops doubles |
| S5.2.3 | `DB` QuickBooks side: `qb_accounts` (chart of accounts; which are bank accounts), `qb_ledger_lines` (from the ledger report; **these drive the numbers**), `qb_reports` (P&L and balance sheet totals per month, **used only to double-check**), stored entities (invoices, bills, payments, deposits, transfers, journal entries, purchases; stored but feeding no number unless the map says so) | Migration + types |
| S5.2.4 | `DB` Stripe side: customers, products, prices, subscriptions + items, invoices + invoice lines (amount after discounts, service period; **these drive MRR**), charges, refunds, payouts, balance transactions, disputes, credit notes (supporting figures) | Migration + types |
| S5.2.5 | `DB` `counterparties` (customers and vendors across both sources) and `record_links` (Stripe invoice ↔ QuickBooks invoice; Stripe payout ↔ bank deposit) | Migration + types |
| S5.2.6 | `DB` Flags on rows: non-USD (stored, left out of sums), test mode, uncategorised, opening-balance entry | Columns + indexes |
| S5.2.7 | `DB` `SEC` RLS on every data table (company members read; only jobs write) and indexes for the engine's queries | RLS tests pass |
| S5.2.8 | `DOC` Data dictionary: every table and column in plain English, with an example | `docs/data/dictionary.md` |

### S5.3 · Metric source map as code

| ID | Block | Done when |
|---|---|---|
| S5.3.1 | `DOC` Machine-readable map (one entry per V1 metric: allowed tables and fields, edge cases, the test it must pass, rules version) | `docs/data/metric-map.yaml` |
| S5.3.2 | `BE` A guard that the engine may only read fields the map allows ("nothing feeds a number unless it's listed") | Unit test fails on an unlisted field |
| S5.3.3 | `DOC` One page per metric in `docs/engine/` generated from the map | Pages render |

### S5.4 · Practice company and answer key

| ID | Block | Done when |
|---|---|---|
| S5.4.1 | `OWNER` Practice company identity under a dedicated company email (owner's Q19) | Accounts exist |
| S5.4.2 | `BE` Script: create 24 months of QuickBooks sandbox activity (customers, vendors, invoices, bills, payroll-like expenses, transfers, a few deliberate edge cases) | Script reruns from empty |
| S5.4.3 | `BE` Script: create matching Stripe sandbox history (products, prices, subscriptions, annual plans, discounts, refunds, a failed payment, payouts), using the method chosen in S0.5.3 | Script reruns from empty |
| S5.4.4 | `TEST` Answer key: the expected value of every V1 metric, month by month, worked by hand or spreadsheet from the agreed rules | `docs/data/answer-key.md` + CSV |
| S5.4.5 | `OWNER` The owner signs off the answer key | Signed copy in `docs/data/` |
| S5.4.6 | `DOC` A plain list of the deliberate edge cases planted in the practice company and what each should trigger | `docs/data/practice-company.md` |

### S5.5 · Fixtures so the lanes can run in parallel

| ID | Block | Done when |
|---|---|---|
| S5.5.1 | `TEST` Canonical fixtures for the practice company (cleaned rows ready to load) | `pnpm fixtures:load` fills a local DB |
| S5.5.2 | `TEST` Northstar fixtures from the Drive sample data, with Track 2's known problems written next to them (about 60 broken QuickBooks amounts, double-paid purchases, a failed $3,500 payment still counted, a $500 refund taken twice, cash below zero from March 2026) | Fixtures + notes |
| S5.5.3 | `TEST` Raw API response fixtures (from the S0 spikes) for connector unit tests | Saved under `packages/connectors/fixtures/` |

---

## S6 · Live Stripe

**Goal:** one click connects a Stripe account. 24 months of history load, changes arrive every night and on "Refresh now", and the cleaned Stripe tables hold everything MRR, ARR and churn need.

**Done when (demo):**
1. In onboarding, "Connect Stripe" opens Stripe, the founder approves read-only access, and they land back on our page as connected.
2. The first load of the sandbox's 24 months completes with live progress on the "reading your books" screen.
3. Changing a subscription in the sandbox shows up after "Refresh now", and after the nightly run.
4. "Last synced at" is correct, and a broken connection shows "may be out of date" plus a reconnect button.
5. The MRR inputs reconcile with the MRR on Stripe's own Billing overview, or the difference is explained (the familiarity trap).

**Sections:** §4. **Depends on:** S4 (onboarding steps), S5 (schema), S0.5.1 (method).

### S6.1 · One-click connect

| ID | Block | Done when |
|---|---|---|
| S6.1.1 | `BE` Start and callback routes for the method chosen in DEC-08 (state parameter, CSRF protection, error handling) | The round trip works on the sandbox |
| S6.1.2 | `BE` `SEC` Store the connected account ID and any tokens encrypted (DEC-07); never in logs or the browser | Secret scan + log check pass |
| S6.1.3 | `BE` Disconnect: revoke access at Stripe, mark the connection disconnected, keep the data marked "disconnected" | Works and is logged |
| S6.1.4 | `FE` Connect states wired to the real flow (connecting, connected, failed, cancelled, reconnect) | Matches the S2 spec |
| S6.1.5 | `DOC` Connect sequence diagram and a runbook for testing with the sandbox | Docs merged |

### S6.2 · First load (24 months)

| ID | Block | Done when |
|---|---|---|
| S6.2.1 | `BE` Job: list and page through customers, products, prices, subscriptions, invoices + lines, charges, refunds, payouts, balance transactions, disputes, credit notes | All objects land in `raw_records` |
| S6.2.2 | `BE` Steps that resume after a failure (cursor saved per object type); pacing within Stripe's rate limits | A killed job resumes where it stopped |
| S6.2.3 | `BE` Progress events per object type to the "reading your books" screen and the admin console | Live progress shows |
| S6.2.4 | `BE` Email the founder when the first load finishes (if they left the page) | Email arrives |

### S6.3 · Keep fresh

| ID | Block | Done when |
|---|---|---|
| S6.3.1 | `BE` `POST /api/webhooks/stripe-data` for connected-account events: signature check, idempotent by event ID, ordering-safe | Test events are processed once |
| S6.3.2 | `BE` Nightly catch-up from Stripe's events list since the last sync (covers missed webhooks) | Missed events are recovered |
| S6.3.3 | `BE` "Refresh now" (rate-limited per company) | Button triggers a sync |
| S6.3.4 | `BE` Schedule: one sync per company per night, in the company's timezone, after which an engine run is queued | Runs nightly locally |

### S6.4 · Raw → cleaned

| ID | Block | Done when |
|---|---|---|
| S6.4.1 | `BE` Mappers from raw Stripe objects to the cleaned tables (amounts in cents, currency, service periods, discounts) | Unit tests on fixtures |
| S6.4.2 | `BE` Edits create a new version; deletes and voids are marked, never erased | Tests prove history is kept |
| S6.4.3 | `BE` Flag test-mode records (they are ignored in sums for real companies, and counted for the practice company via its test-company setting) | Tests for both settings |
| S6.4.4 | `BE` Non-USD rows stored, flagged and left out of sums | Test proves exclusion |

### S6.5 · Sync status and health

| ID | Block | Done when |
|---|---|---|
| S6.5.1 | `BE` Sync log per run (counts, duration, errors) and "Last synced at" per connection | Shown in Connections |
| S6.5.2 | `BE` A failed sync or broken connection creates a High item (consumed by S13) and keeps the last good data | Test covers both |
| S6.5.3 | `FE` Connections page: status like Stripe's own app pages (connected, last synced, Refresh now, reconnect, disconnect) | Matches the S2 spec |

### S6.6 · Tests and the familiarity check

| ID | Block | Done when |
|---|---|---|
| S6.6.1 | `TEST` Connector unit tests on recorded fixtures (no network in CI) | Green in CI |
| S6.6.2 | `TEST` A sandbox end-to-end run (local, on demand): connect → first load → change → refresh | Script documented |
| S6.6.3 | `TEST` Compare our MRR inputs with the MRR on Stripe's Billing overview for the sandbox; write down every reason they may differ (annual plans, discounts, timing) | `docs/data/stripe-mrr-reconciliation.md` |

---

## S7 · Live QuickBooks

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
