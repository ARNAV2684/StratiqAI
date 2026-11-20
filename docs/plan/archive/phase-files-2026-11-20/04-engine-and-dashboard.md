> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/04-engine-and-dashboard.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 4 · Engine and dashboard (S8, S9, S10)

Back to the [master plan](README.md).

The rule for this phase: **calculate once, save it, and let everything else read it.** The engine is pure TypeScript with no network or database calls inside it, so it can be tested against the signed answer key. Every result belongs to a saved run that is never overwritten. The dashboard, the email and the AI CFO all read the same run.

---

## S8 · Engine v1: one set of numbers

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

---

## S9 · Dashboard on real numbers

**Goal:** the Nova dashboard shows the latest saved run. Every number drills down to the rows behind it, and every number matches what Stripe and QuickBooks show or explains why it doesn't.

**Done when (demo):**
1. A founder of the practice company signs in and sees Home, Cash & runway, Revenue and Spending filled from the latest run.
2. Clicking any number opens the rows behind it.
3. The date range and "compare to previous period" work everywhere.
4. The privacy toggle hides all numbers.
5. It works on a phone.
6. The first-look test from S2 is repeated on real numbers and passes.

**Sections:** §2 builds; §5 supplies data. **Depends on:** S2 (design), S8 (runs); S6 and S7 for live data (fixtures until then).

> **Frontend reset (20 Nov 2026):** S2 ports Nova's screens onto a mock saved run. S9's main job is to swap that mock for the real saved runs and add drill-down, date ranges and the checks below. The page names follow Arnav's S2.1 decisions: Nova's Command Center is Home, Cash Forecast is Cash & runway, and Health Check covers Revenue and Spending, unless he says otherwise.

### S9.1 · App shell, for real

| ID | Block | Done when |
|---|---|---|
| S9.1.1 | `FE` Sidebar rooms and the top bar from the S2 spec, wired to routes and roles | Navigation works |
| S9.1.2 | `FE` Global date range (presets like the founders know) + "compare to previous period", kept in the URL | Shareable links keep the view |
| S9.1.3 | `FE` Search (⌘K): pages, metrics, customers, vendors, questions for the AI | Finds each type |
| S9.1.4 | `FE` Privacy toggle: blurs every number (for screen sharing) | One click, remembered |
| S9.1.5 | `FE` Banner for the practice company / test company | Visible on every page |

### S9.2 · Home

| ID | Block | Done when |
|---|---|---|
| S9.2.1 | `FE` "Since yesterday" brief (what changed, from the run diff); the AI's wording arrives in S12 | Shows real changes |
| S9.2.2 | `FE` Metric cards: cash, projected runway (with current beside it), Net Cash Burn, MRR; comparison with the previous period; "more details" | Matches the run |
| S9.2.3 | `FE` Cash projection chart: 24 months, Base with the Best/Worst band, confidence shading, the zero line | Matches the run |
| S9.2.4 | `FE` Action required preview (top 3) | Links into S13's screen |

### S9.3 · Rooms

| ID | Block | Done when |
|---|---|---|
| S9.3.1 | `FE` Cash & runway: cash today, the four burns side by side with plain-English lines, runway (projected + current + confidence), lowest balance, forecast table | All from the run |
| S9.3.2 | `FE` Revenue (Stripe-familiar): MRR, MRR growth, ARR, churn, subscribers, customers list, plan mix, plus the reconciliation note when we differ from Stripe | All from the run |
| S9.3.3 | `FE` Spending (QuickBooks-familiar): profit and loss summary, expenses by the founder's own categories, top vendors, drivers | All from the run |
| S9.3.4 | `FE` Drill-down drawer and full table: rows behind any number, with search, filter and export to CSV | Works for every card |

### S9.4 · Explaining numbers

| ID | Block | Done when |
|---|---|---|
| S9.4.1 | `FE` The "explain" pattern on every metric: plain-English line, technical name, "show the maths" (formula with this month's figures) | On every card |
| S9.4.2 | `FE` "Ask about this" opens the AI CFO pre-filled with this number and run (wired in S11) | Deep link works |
| S9.4.3 | `FE` Data age everywhere: "Data as of … · Last synced …" | Visible on every page |

### S9.5 · Quality

| ID | Block | Done when |
|---|---|---|
| S9.5.1 | `FE` Empty, loading, partial-data and error states for every page (e.g. "Stripe not connected") | Each state reviewed |
| S9.5.2 | `FE` Phone layout | Usable at phone width |
| S9.5.3 | `TEST` Accessibility checks; keyboard navigation | Automated check passes |
| S9.5.4 | `TEST` Performance: pages load fast with 24 months of data | Budget written and met |
| S9.5.5 | `BE` Analytics events (no financial values): page views, drill-downs, and whether a visit came from an email or on the founder's own (the "comes back by choice" measure) | Events visible in analytics |
| S9.5.6 | `TEST` Repeat the first-look test on real numbers | Findings logged and fixed |

---

## S10 · Scenarios and financial memory

**Goal:** a founder can try a Custom scenario, watch the chart change, save it with a reason, and see every past change: who made it, when and why. The scenario page uses your notebook's idea, "if I do this, this happens" next to "right now".

**Done when (demo):**
1. Base, Best and Worst are shown, read-only, with explanations.
2. In Custom, changing revenue growth, expense growth or the caps updates the chart instantly as a trial run; nothing is saved.
3. "Save with a reason" creates a new assumptions version and an engine run; old versions are kept.
4. The Decisions history lists every change and dismissal with who, when and why.
5. Custom never changes a card, Base, Best, Worst or an AI answer about current numbers.

**Sections:** §5 (versioning, runs) and §2 (screens). **Depends on:** S8, S9.

> **Frontend reset (20 Nov 2026):** the scenario screens start from Nova's Decision Lab, and the Decisions history from Nova's Memory page, as Arnav directs in S2.

### S10.1 · Assumptions and decisions store

| ID | Block | Done when |
|---|---|---|
| S10.1.1 | `DB` `assumption_sets` (versioned; default vs founder change; effective date; reason; author) | Migration + types |
| S10.1.2 | `DB` `decision_events`: structured events (assumption changed, item dismissed with a reason, bank account confirmed) | Migration + types |
| S10.1.3 | `BE` Rules on what founders may change: only Custom inputs (revenue growth, expense growth, caps) plus bank-account confirmation; no cash floor; no "save to base" in V1 | Server rejects anything else |
| S10.1.4 | `SEC` Every change writes to the audit log | Test |

### S10.2 · Trial runs

| ID | Block | Done when |
|---|---|---|
| S10.2.1 | `BE` Trial run: the engine runs in memory with the edited inputs and returns the Custom series without saving | Fast enough to update while dragging a slider |
| S10.2.2 | `BE` Save: a new assumption version, then a saved engine run triggered by "saved Custom change" | Both rows exist |

### S10.3 · Scenario screens

| ID | Block | Done when |
|---|---|---|
| S10.3.1 | `FE` Scenarios page: Base, Best and Worst with one-line explanations of how each is built | Matches the run |
| S10.3.2 | `FE` Custom editor: sliders and inputs for revenue growth, expense growth and caps, with a live chart; "right now" vs "if I do this" side by side | Works on fixtures |
| S10.3.3 | `FE` Save with a reason (required), version list, compare two versions | Works |
| S10.3.4 | `FE` Chart-only rule shown clearly ("Custom shows on this chart only") | Copy reviewed |

### S10.4 · Decisions history

| ID | Block | Done when |
|---|---|---|
| S10.4.1 | `FE` Timeline of decision events with filters (assumptions, dismissals, confirmations) | Works |
| S10.4.2 | `BE` The read API that the AI CFO uses in S11 and S12 | Typed and tested |
| S10.4.3 | `DOC` Assumptions and decisions model | `docs/engine/assumptions.md` |

### S10.5 · Tests

| ID | Block | Done when |
|---|---|---|
| S10.5.1 | `TEST` A Custom change never alters Base, Best, Worst, the cards or current-number answers | Tests |
| S10.5.2 | `TEST` End to end: edit → trial → save with reason → history shows it → a new run exists | Playwright green |
