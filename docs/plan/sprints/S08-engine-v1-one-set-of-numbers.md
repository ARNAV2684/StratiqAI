> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S08-engine-v1-one-set-of-numbers.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S8 · Engine v1: one set of numbers

[Master plan](../README.md) · [All sprints](README.md) · previous: [S7](S07-live-quickbooks.md) · next: [S9](S09-dashboard-on-real-numbers.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S8.md` (written during the walk)

## In simple words

The engine: the maths that turns the books into numbers (cash, burn, MRR, runway, a 24-month forecast, Base/Best/Worst). It runs once, saves the result forever, and must match the signed answer key exactly.

## Where it stands (20 Nov 2026)

The engine core is fixed and parked on `parked/s8-engine-core` (draft #379); it matches the answer key on every row it covers. Runway, forecast, scenarios and saved runs are not built.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S5](S05-one-shape-for-data.md) |
| **Needs from outside** | None (it works on the practice company). |
| **Sprints that need this one** | [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md) |
| **Note** | Does not need S6 or S7; it runs on S5's fixtures. |

## Background (from Phase 4 · Engine and dashboard (S8, S9, S10))

The rule for this phase: **calculate once, save it, and let everything else read it.** The engine is pure TypeScript with no network or database calls inside it, so it can be tested against the signed answer key. Every result belongs to a saved run that is never overwritten. The dashboard, the email and the AI CFO all read the same run.

## The plan: goal, demo, chunks and blocks

**Goal:** every agreed V1 metric is calculated once per run, saved forever, and matches the signed answer key.

**Done when (demo):**
1. Running the engine on the practice company produces every V1 metric for every month.
2. The golden tests compare it with the answer key and all pass.
3. The back-test "as of 6 months ago" runs and its report is written.
4. Every number in a run can be traced to its source rows.
5. Our MRR and revenue are compared with Stripe's and QuickBooks' own figures, and each gap has a written reason.

**Sections:** §5. **Depends on:** S5 (fixtures and answer key). It does not need S6/S7 to start.

### S8.1 · Rules as code

| ID | Block | Done when |
|---|---|---|
| S8.1.1 | `BE` `packages/engine` structure: typed inputs (from the canonical schema), typed outputs, a `RULES_VERSION` constant, no I/O | Lint wall passes |
| S8.1.2 | `BE` Shared helpers: full-month windows ("this month isn't finished yet"), money in cents, rounding rules, period maths | Unit tests |
| S8.1.3 | `BE` Input loader (outside the engine) that reads only what the metric map allows (S5.3.2) | Guard test passes |
| S8.1.4 | `DOC` Engine principles page: inputs, determinism, versions, how to add a metric | `docs/engine/README.md` |

### S8.2 · Today's numbers

| ID | Block | Done when |
|---|---|---|
| S8.2.1 | `BE` Cash: bank balances from the confirmed bank accounts | Golden test |
| S8.2.2 | `BE` The four burns with the owner's Q7 definitions: **Gross Burn, Cash Burn, Operating Net Burn, Net Cash Burn** | Golden test per burn |
| S8.2.3 | `BE` MRR from invoice lines linked to a subscription, net of discounts, recurring only, annual ÷ 12; refunds and failed payments don't change MRR | Golden test (Northstar series too) |
| S8.2.4 | `BE` ARR, churn, customer concentration | Golden tests |
| S8.2.5 | `BE` Revenue and spending summaries (P&L view) and expenses by the founder's own QuickBooks categories | Matches QuickBooks' P&L |
| S8.2.6 | `BE` Drivers: the biggest movers in revenue (customers, plans) and in costs (categories, vendors) month over month (the open Lucid comment: "deep dive into revenue and cost drivers"; in scope per DEC-20) | Golden test on planted edge cases |

### S8.3 · Runway and forecast

| ID | Block | Done when |
|---|---|---|
| S8.3.1 | `BE` Current runway = cash ÷ 6-month average Net Cash Burn (full months only) | Golden test |
| S8.3.2 | `BE` Monthly forecast, 24 months, starting from the average of the last 3 complete months; growth from the P&L average | Golden test |
| S8.3.3 | `BE` Growth caps: 20% a month for months 1–12, 10% for months 13–24, in both directions; capped months are flagged | Tests at the cap edges |
| S8.3.4 | `BE` **Projected runway (the headline)** = the first month projected cash reaches zero; ">24 months" plus the lowest projected balance when it never does | Golden test |
| S8.3.5 | `BE` Base (model-driven, not editable), Best and Worst (the best and worst of three windows: 3 months, 6 months, full history) | Golden tests |
| S8.3.6 | `BE` Confidence labels: months 13–24 lower; under 6 full months of history means lower confidence with a warning (L14) | Tests per label |

### S8.4 · Saved engine runs

| ID | Block | Done when |
|---|---|---|
| S8.4.1 | `DB` `engine_runs`: run ID, time, trigger (nightly, saved Custom change, manual), data version (sync runs used), rules version, assumptions version, input hash, status | Migration + types |
| S8.4.2 | `DB` `engine_results`: metric × period × scenario values, plus series, linked to the run; never updated in place | Migration; updates blocked by a trigger |
| S8.4.3 | `DB` `result_sources`: for each result, the source rows (or row sets) behind it | Any number → its rows |
| S8.4.4 | `BE` Run job: after every nightly sync, after every saved Custom change, and on demand | Runs appear in the table |
| S8.4.5 | `BE` A run that fails keeps the previous run as "latest" and creates a High item | Test |

### S8.5 · Golden tests and back-test

| ID | Block | Done when |
|---|---|---|
| S8.5.1 | `TEST` Golden tests: every metric, every month vs the signed answer key, to the cent | CI gate |
| S8.5.2 | `TEST` Northstar fixtures with its known problems: the engine flags them and doesn't silently absorb them | Tests |
| S8.5.3 | `TEST` Back-test: run as of 6 months ago and compare the forecast with what actually happened | `docs/engine/backtest.md` |
| S8.5.4 | `TEST` Property tests (e.g. adding a cost never increases runway; caps hold for any input) | Tests in CI |

### S8.6 · Matching what founders see elsewhere

| ID | Block | Done when |
|---|---|---|
| S8.6.1 | `BE` Compare our MRR with the Stripe-side MRR figure; store the gap and its reason (annual plans, discounts, timing) | A reason note on every gap |
| S8.6.2 | `BE` Compare Stripe revenue with QuickBooks revenue; over 10% creates a Medium item that names the annual-plan cause when it applies (owner Q10) | Test |
| S8.6.3 | `DOC` "Why our number may differ from Stripe or QuickBooks", one plain-English page used by the app and the AI | `docs/engine/differences.md` |

### S8.7 · Engine API (read-only)

| ID | Block | Done when |
|---|---|---|
| S8.7.1 | `BE` Latest run for a company; metric by period; series; Base/Best/Worst | Typed functions + tests |
| S8.7.2 | `BE` Drill-down: from a result to its source rows (paged) | Works on fixtures |
| S8.7.3 | `SEC` All reads scoped by company through RLS | RLS tests |
