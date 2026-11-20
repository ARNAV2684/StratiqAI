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
