> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S09-dashboard-on-real-numbers.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S9 · Dashboard on real numbers

[Master plan](../README.md) · [All sprints](README.md) · previous: [S8](S08-engine-v1-one-set-of-numbers.md) · next: [S10](S10-scenarios-and-financial-memory.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The dashboard on real numbers: Nova's screens (ported in S2) now read the saved engine run. Every number can be clicked to see the rows behind it, and matches Stripe and QuickBooks or explains why not.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S2](S02-the-frontend-nova-based-directed-by-arnav.md), [S8](S08-engine-v1-one-set-of-numbers.md) |
| **Needs from outside** | None. |
| **Sprints that need this one** | [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S14](S14-hardening-and-trust.md), [S15](S15-staging-the-back-test-and-the-owners-test.md) |
| **Note** | Runs on the practice company until S6 and S7 bring live data. |

## Background (from Phase 4 · Engine and dashboard (S8, S9, S10))

The rule for this phase: **calculate once, save it, and let everything else read it.** The engine is pure TypeScript with no network or database calls inside it, so it can be tested against the signed answer key. Every result belongs to a saved run that is never overwritten. The dashboard, the email and the AI CFO all read the same run.

## The plan: goal, demo, chunks and blocks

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

### S9.6 · From the competitor study: real numbers into the S2.6 pieces

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). The look comes from S2.6; the facts come from S8.8. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S9.6.1 | `FE` Honest states on the real run status (S2.6.1 + S8.8.3) | Each state appears on the fixtures that cause it |
| S9.6.2 | `FE` Trust line on Home with real counts and checks (S2.6.3 + S8.8.2) | Matches the run |
| S9.6.3 | `FE` Insight cards on Home and Spending from real insight facts (S2.6.5 + S8.8.4) | Matches the run |
| S9.6.4 | `FE` "Just landed" from the latest Stripe payouts and QuickBooks rows (S2.6.6) | Matches the raw store |
| S9.6.5 | `FE` Statement table in Spending (S2.6.7); extends S9.3.3 | Matches QuickBooks' P&L |
| S9.6.6 | `FE` Runway chart danger line and cash-zero marker (S2.6.8); extends S9.2.3 | Matches the run |
| S9.6.7 | `FE` AI and cloud spend panel (S2.6.9 + S8.8.6) | Matches the run |
| S9.6.8 | `SEC` Vendor marks in the drawer: initials by default. Real logos only from a bundled set or from a provider added to the subprocessors list, because a logo service would see the founder's vendor names | Decision written; no vendor name leaves our servers without it |
| S9.6.9 | `TEST` The first-look test (S9.5.6) also checks that founders read the honest states correctly | Findings logged and fixed |
