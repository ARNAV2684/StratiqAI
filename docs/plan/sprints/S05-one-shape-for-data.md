> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S05-one-shape-for-data.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S5 · One shape for data

[Master plan](../README.md) · [All sprints](README.md) · previous: [S4](S04-onboarding-and-billing.md) · next: [S6](S06-live-stripe.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

One shape for all the data: decide what every number means, design the tables that hold a raw copy and a cleaned copy of the books, turn the Metric Source Map into code, and prepare a practice company with a signed answer key to test against.

## Where it stands (20 Nov 2026)

S5.1 decisions done (Arnav, 19 Nov), S5.3 and S5.4 done. S5.2 tables not built; S5.5 fixtures not started. The answer key waits for the owner's sign-off.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S0](S00-home-base.md) |
| **Needs from outside** | The owner's sign-off on the answer key. |
| **Sprints that need this one** | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md) |
| **Note** | Needs only S0's spikes. |

## Background (from Phase 3 · Data in (S5, S6, S7))

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

## The plan: goal, demo, chunks and blocks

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
