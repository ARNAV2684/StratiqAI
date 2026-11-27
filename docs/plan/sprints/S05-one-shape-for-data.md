> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S05-one-shape-for-data.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S5 · One shape for data

[Master plan](../README.md) · [All sprints](README.md) · previous: [S4](S04-onboarding-and-billing.md) · next: [S6](S06-live-stripe.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

One shape for all the data: decide what every number means, design the tables that hold a raw copy and a cleaned copy of the books, turn the Metric Source Map into code, and prepare a practice company with a signed answer key to test against.

## Where it stands (26 Nov 2026)

S5.1 decisions done (Arnav, 19 Nov), S5.3 and S5.4 done. **Complete on 26 Nov:** S5.2 tables, the dictionary and the loader merged (#403), in the cloud, and the practice company loaded there. The answer key waits for the owner's sign-off. **Briefed in the walk on 26 Nov** (Arnav: "park this in S4 for now, now brief me for S5"); see the end of this page.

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

## The walk: briefing, Arnav's words, what was done

### S5 · One shape for data — briefing (26 Nov 2026)

Asked for by Arnav on 26 Nov: "park this in S4 for now, now brief me for S5". S4 is parked with PR #402 open (see S4's page).

#### In one line

Build the place where every company's books will live, a raw copy and a cleaned copy, so the engine (S8) and the real connectors (S6, S7) have one shape to read and write.

#### What this sprint delivers

At the end: the database has the tables for QuickBooks and Stripe data, an exact raw copy of everything received, and the cleaned rows the numbers are worked out from, each locked to its own company. A plain-English dictionary explains every table and column. One command loads the practice company (Fernhollow Software) into the database, so the engine can be built and tested on it before any real company connects.

#### What already exists (checked on main, 26 Nov)

- **S5.1 decisions: done.** Arnav decided all 20 on 19 Nov; ADR-0041 to 0047 (map follows the questionnaire, D4, D5, D8, D9, what's in or out of V1), ADR-0015 (short history), ADR-0032/0046 (no CSV upload).
- **S5.3 the metric map as code: done.** `docs/data/metric-map.yaml`, a guard in `packages/engine` that stops the engine reading any field the map doesn't allow (with a test), one generated page per metric in `docs/engine/metrics/`.
- **S5.4 practice company and answer key: done, except two owner items.** Fernhollow Software: 24 months of made-up books, generated by one script that writes the same files every time, in three forms: as Stripe's API would send them, as QuickBooks' API would send them, and as cleaned rows. The answer key (every V1 number, month by month) was worked out by a separate Python script and matches. Waiting on the owner: his sign-off on the answer key (S5.4.5) and a dedicated email for the practice company (S5.4.1).
- **S5.5 fixtures: partly.** The cleaned rows exist as files (`fixtures/practice-company/canonical/`), and the API-shaped files serve as raw responses for connector tests. Missing: a command that loads them into a database, and the Northstar sample data with its known problems (S5.5.2).

#### What's missing

1. **S5.2 the tables** (the main work): connections and sync runs; the raw store (append-only, an exact copy of every API object, no doubles); the QuickBooks tables (accounts, ledger lines that drive the numbers, report totals used only to double-check); the Stripe tables (customers, products, prices, subscriptions, invoices and lines that drive MRR, charges, refunds, payouts, balance transactions); counterparties and the links between Stripe and QuickBooks records; flags (non-USD, test mode, uncategorised, opening balance); row-level security on every table (company members read, only background jobs write) with tests.
2. **S5.2.8 the data dictionary**: every table and column in plain English, with an example.
3. **S5.5.1 the loader**: `pnpm fixtures:load` fills a database with the practice company.
4. **S5.5.2 Northstar fixtures**: the Drive sample company with its planted problems (about 60 broken QuickBooks amounts, double-paid purchases, a failed $3,500 payment still counted, a $500 refund taken twice, cash below zero from March 2026).

#### Recommended order

S5.2 tables (with their database tests) → S5.2.8 dictionary → S5.5.1 loader → S5.5.2 Northstar. No screens change in S5.

#### What Arnav needs to decide or provide

- Where the practice company gets loaded: only CI's throwaway database, or also the cloud project (so the app could read it from the database later).
- Northstar fixtures now, or later.
- The owner's sign-off on the answer key: chase now, or build on it as a working baseline.

Note for the build: #402 (parked) adds migration `20261124090000`. S5's migrations come later in time, so they don't clash; whichever merges second keeps working.

#### Arnav's words

- 26 Nov, answered as multiple choice (two after an explanation he asked for):
  - Where the practice company is loaded: **"Also the cloud database"**. `pnpm fixtures:load` fills CI's throwaway database and, on purpose, the cloud project StratiqAI too, as a flagged test company.
  - Northstar: Arnav asked "if I select the later option all these things like double payment and error catch will be done in S8 right?" Answer given: the catching is built in S7.4.3 (duplicates), S8.5.2 (engine flags Northstar's problems) and S13.1.2 (shown to the founder) either way; only the test data's timing changes. Then: **"Later, in S8 (Recommended)"**. S5.5.2 moves to S8, next to S8.5.2.
  - Answer key: Arnav asked "what do you mean by this explain me and then ask me again". Explained as the exam answer sheet the engine must match, and why the owner confirms the definitions. Then: **"Use it now, ask owner (Recommended)"**. A working baseline, not final; "sign the answer key" goes on the owner's list (S5.4.5 stays open).
- 26 Nov: **"go"** for S5 as briefed: S5.2 tables, S5.2.8 dictionary, S5.5.1 loader (test and cloud databases).

#### Done after "go"

**Built 26 Nov**, branch `s5-2-canonical-schema`, [PR #403](https://github.com/ARNAV2684/StratiqAI/pull/403), **merged 26 Nov** after CI passed (Arnav: "Yes, all of it"; end-to-end 9 minutes; the loader filled every table with the expected counts):
- **S5.2 tables** (migration `20261126090000_canonical_data.sql`): connections (a reference to the token, never the token; audited) and sync runs; the raw store (append-only, the same copy stored once, changes get the next version); the cleaned QuickBooks and Stripe rows with exactly the fields of `canonical-shapes.md`; counterparties, record links and data coverage. Flags: non-USD, Stripe test mode, uncategorised, opening balance. Members read; staff see connections and syncs, numbers only with break-glass; nobody signed in writes. New database test 0013; the every-company-table sweep now covers all 19 new tables.
- **S5.2.8** `docs/data/dictionary.md`: every table and column in plain English with Fernhollow examples.
- **S5.5.1** `pnpm fixtures:load`: loads Fernhollow's raw files and cleaned rows into Practice Co (only into a company flagged as a test company), records a sync run, and reads every table back to check the counts. CI runs it on its throwaway database; unit tests prove every field in the files is a real column.
- Locally: format, lint, typecheck and unit tests pass. The database tests and the loader run only in CI.
- **Cloud steps, 26 Nov** (Arnav: "Check CI now and complete sprint 5"):
  - The migration is applied to StratiqAI as `20261126142429`. Security advisors: database clean; two auth notes, the deliberate long link expiry and leaked-password protection (a dashboard setting).
  - Repo file renamed to that version and database types regenerated from the cloud: [PR #404](https://github.com/ARNAV2684/StratiqAI/pull/404), **merged 27 Nov** after CI passed (Arnav: "Yes, merge #404").
  - `pnpm fixtures:load` run against the cloud: Fernhollow is in Practice Co, every count as expected (846 raw copies, 933 ledger lines, 209 invoice lines…). Checked independently: the 12 paid invoices of 16 Nov 2026 total $34,000.00, the load is a successful sync run, and the data covers 1 Nov 2024 to 19 Nov 2026.
- **S5 complete** on 26 Nov: every block built, except the two owner items below and Northstar (moved to S8).
- **Closed on 27 Nov** (Arnav: "Move to next sprint").

#### Left open

- S5.5.2 Northstar fixtures: moved to S8 (Arnav). S5.4.1 the practice company's own email and S5.4.5 the owner's answer-key sign-off: with the owner.

