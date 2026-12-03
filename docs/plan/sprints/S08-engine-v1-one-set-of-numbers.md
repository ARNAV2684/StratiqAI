> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S08-engine-v1-one-set-of-numbers.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S8 · Engine v1: one set of numbers

[Master plan](../README.md) · [All sprints](README.md) · previous: [S7](S07-live-quickbooks.md) · next: [S9](S09-dashboard-on-real-numbers.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The engine: the maths that turns the books into numbers (cash, burn, MRR, runway, a 24-month forecast, Base/Best/Worst). It runs once, saves the result forever, and must match the signed answer key exactly.

## Where it stands (30 Nov 2026)

**Closed 30 Nov** (Arnav: "close s8", then "Close S8, don't start S9"). **Done** in six chunks, all merged with `main` green after each: A the engine core (#421), B runway, the forecast and Base/Best/Worst (#423), C saved runs, in the staging database (#424), D the proving tests: Northstar, the back-test, the rule tests (#425), E matching Stripe and QuickBooks and the read API (#426, #427), F the competitor-study facts (#430). Every one of the answer key's 2,305 rows matches to the cent, and every number leads to its source rows. S9 is not started. Left open (the owner's sign-off on the answer key, and items handed to S9 and S13): the end of this page.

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
| S8.1.3 | `BE` Input loader (outside the engine) that reads only what the metric map allows (S5.3.2). Moved to chunk C on 29 Nov (Arnav), where the run job first reads the database | Guard test passes |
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

### S8.8 · From the competitor study: the facts the new screens need

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). The engine still does all the maths; these blocks give the S2.6 pieces numbers to show. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S8.8.1 | `BE` **Track record:** at the end of each past month, Base's call for the bank balance three months on, against what the bank then held; the hit rate "cash calls within 10%: N of M" (Arnav, 30 Nov 2026: "Real cash 3 months on"; it replaces runway calls within one month). At onboarding, replay the 24 loaded months so it shows from day one. Builds on the back-test (S8.5.3) and saved runs (S8.4) | Golden test on the practice company; method written in `docs/engine/track-record.md` |
| S8.8.2 | `BE` Evidence counts per result: how many QuickBooks rows and Stripe invoices sit behind it (from `result_sources`, S8.4.3), plus run totals for the Home trust line | The API returns the counts; test |
| S8.8.3 | `BE` One status per result for the honest states: open month (provisional), estimated (short history or capped growth), confidence, data age | The API returns it; a test per state |
| S8.8.4 | `BE` Insight facts: the top 4 movers per area, each with amount, % and the vendor or customer, ready to be written as sentences (from the drivers, S8.2.6) | Golden test on planted movers |
| S8.8.5 | `BE` Good-news facts: positive movers (a segment growing, a cost falling, annual plans bringing cash forward) for S13's good-news items | Golden test |
| S8.8.6 | `BE` "AI and cloud spend": a vendor group (OpenAI, Anthropic, AWS, Google Cloud, Azure and similar) inside the vendor drivers (ADR-0047). A view only; treating it as cost of revenue is ADR-0044's job, after V1 | Test on planted vendors |
| S8.8.7 | `BE` **Hire input for Custom (L19):** how many people, monthly cost each, start month; the cost is added on top of forecast expenses from that month on, as a fixed monthly amount the growth rates and caps don't scale. Custom only; Base, Best and Worst never change | Golden tests: one hire, two hires, a start month in the past, a start beyond 24 months |

## The walk: briefing, Arnav's words, what was done

### S8 · Engine v1 — briefing (29 Nov 2026)

#### In one line

The engine turns the books S5–S7 load into the numbers a founder reads (cash, the four burns, MRR, runway, a 24-month forecast with Base, Best and Worst), saves each run forever, and must match the signed answer key exactly.

#### What this sprint delivers

One engine that every screen, email and the AI CFO reads from, so StratiqAI has one set of numbers. Each run is saved and never overwritten, every number can be traced to the QuickBooks or Stripe rows behind it, and the golden tests prove it matches the answer key to the cent. S9 (the dashboard on real numbers), S10, S11 and S13 all wait on it. S8 has no screens of its own; S9 shows its numbers.

#### What already exists

- **Parked** on `parked/s8-engine-core` (draft #379), fixed in stabilization (19 Nov): the engine core, 15 files, about 2,800 lines. It covers cash, the P&L view, the four burns, MRR and its movements, ARR, churn, concentration, drivers, look-alike duplicates and notices, with the golden test (every row it produces matches the answer key, 1,500+ rows). The branch is 114 commits behind `main`. It was built before the real cleaned tables (S5.2, 26 Nov) and the QuickBooks cleaner (S7, 28 Nov), so its input shapes must be checked against what was actually built.
- **On `main`:** `packages/engine` with the metric-map guard (S5.3); the practice company and its answer key (S5.4; the owner's sign-off is still open, #207); the practice saved run and its contract (`packages/mock-run`); the nightly QuickBooks job already says "then an engine run for S8".
- **Not built:** runway and the forecast (S8.3), saved runs (S8.4), the Northstar fixtures (moved here from S5.5.2), the back-test and property tests (S8.5), matching Stripe and QuickBooks (S8.6), the read API (S8.7) and the competitor-study facts (S8.8).

#### The order

| Chunk | What | On screen? |
|---|---|---|
| **A** · The engine core comes back (S8.1–S8.2, S8.5.1) | Restored file by file from the parked branch, checked against the real cleaned tables, the golden test green. S8.1.3 moved to C | No |
| **B** · Runway and forecast (S8.3) | Current and projected runway, the 24-month forecast, growth caps, Base/Best/Worst, confidence labels | No |
| **C** · Saved runs (S8.4, S8.1.3) | `engine_runs`, `engine_results`, `result_sources` (CI first, then the cloud); the input loader that reads the cleaned rows from the database; the run job after every sync | No |
| **D** · The tests that prove it (S8.5.2–S8.5.4) | Northstar fixtures, the back-test, property tests | No |
| **E** · Matching Stripe and QuickBooks, the read API (S8.6, S8.7) | The gaps and their reasons, the "why our number may differ" page, reads scoped by company | No |
| **F** · The competitor-study facts (S8.8) | Track record, evidence counts, honest states, insight and good-news facts, AI and cloud spend, the hire input | No |

How each chunk is built: `/implement` with `/tdd` (tests through the engine's public entry, against the answer key), then `/code-review`, one chunk at a time.

#### What Arnav needs to decide or provide

- Nothing to start. The answer key's sign-off stays with the owner (#207): if the owner changes the key, the golden tests show exactly which numbers move.

#### Arnav's words

- 29 Nov: "after setting up the Matt Pocock skills, go with Sprint 8."
- 29 Nov: "I have read the brief. Start Sprint 8 step by step, like we were doing for Sprint 7. Also, keep an eye on Sprint 7 and check where it is, and if something is conflicting, tell me, but you start and go with Sprint 8." (His "go" for S8, chunk by chunk, with S7 watched alongside.)
- 29 Nov, after chunk A's code review, Arnav, multiple choice: the small gaps **"Fix the small ones first (Recommended)"** (the front door, the principles page, QuickBooks' net-income line; the database loader, S8.1.3, moves to chunk C); the skills set-up **"Its own small update (Recommended)"**; the local leak check with Docker off **"Send without it (Recommended)"** (the engine files are byte-identical to the parked branch, which GitHub's scan passed on #379; CI scans again).
- 29 Nov, Arnav: "Yes, merge on green" (merge #421 and #422 once CI is green, then start chunk B).
- 29 Nov, Arnav, multiple choice, where chunk B's tests check the numbers: **"Answer key + edge cases (Recommended)"**: every runway and forecast row against the answer key to the cent, plus small made-up companies for the caps at months 12 and 13, cash reaching exactly zero, out of cash already, a month already under way, and under 6 months of history.
- 29 Nov, Arnav, multiple choice, after chunk B's code review: the answer key's calculator rounding a half-cent the other way in one rare case (a figure ending in 5 at the −10% cap) **"Fix the calculator (Recommended)"**; a brand-new company with no finished month and a bank balance at or below zero **"Show no runway yet"** (not "out of cash now": no runway figure until the first month finishes); the small tidy-ups **"Fix them first (Recommended)"**; the local leak check with Docker off **"Send without it (Recommended)"**.
- 29 Nov, Arnav, multiple choice, on chunk B's pull request (#423): **"Yes, merge on green (Recommended)"**.
- 29 Nov, Arnav, multiple choice, on "results keyed by name" (before chunk C): **"By ID, name shown (Recommended)"**: keyed results are filed under their QuickBooks or Stripe ID, which never repeats, with the name kept beside it for screens; the answer key changes the same way. To build in chunk C, before results are saved.
- 29 Nov, Arnav: "Start chunk c" (his go for chunk C). Asked whether to wait and start it in a fresh session from the desktop app (lesson E06) or build it in the chunk B session, multiple choice: **"Build it here now"**.
- 29 Nov, Arnav, multiple choice, after the chunk C briefing: where the tests check things **"Answer key, database, job (Recommended)"** (numbers filed by ID still match the answer key; GitHub's throwaway database proves saved runs can't be changed and only the company sees them; the run job is tested with a pretend database, for success and failure); a failed run's High alert **"Record it now, alert in S13 (Recommended)"** (S8.4.5: the failed run is saved with its reason and the last good run stays latest; S13 turns it into a High item).
- 29 Nov, Arnav, after a screen preview stalled during chunk C: "Stop it and keep building. And if for later chunks do tests like you do but don't start preview for any chunk in sprint 8" (no browser preview in any S8 chunk; tests only).
- 29 Nov, Arnav, multiple choice, when the engine runs (S8.4.4): after a founder first connects their books or taps "Refresh now", **"Yes, straight away (Recommended)"**: the engine runs as soon as that sync finishes, as well as after the nightly sync.
- 29 Nov, Arnav, multiple choice, during chunk C: sending it early as a draft so GitHub's throwaway database tests the new tables **"Yes, send it early (Recommended)"**; the local leak check with Docker off **"Send without it (Recommended)"**.
- 29 Nov, Arnav, multiple choice, adding the three saved-run tables to the StratiqAI staging database: **"Yes, once it passes (Recommended)"** (only after GitHub's test of the tables is green, then Supabase's safety checks).
- 29 Nov, Arnav, on checking GitHub's tests: "You auto check by polling" (the session watches each run itself instead of waiting for "check").
- 29 Nov, Arnav: "Always auto check for these GitHub ci checks add this in rules" (written into `08-how-we-work-sprint-by-sprint.md` and the repo's `CLAUDE.md`).
- 29 Nov, Arnav, multiple choice, after chunk C's code review: numbers worked out from other numbers **"Through their parent numbers (Recommended)"** (each points to the numbers it is made from, which point to their rows; the drill-down in chunk E follows the chain; nothing more stored now); a run the database refuses to save **"Save it as a failed run (Recommended)"** (after the last retry); the 2-minute gathering of a night's syncs **"Keep the 2-minute wait (Recommended)"**; the small fixes **"Fix them first (Recommended)"**.
- 29 Nov, Arnav, multiple choice, after the app's safety check blocked the follow-up migration (it removes two unused indexes): **"Yes, apply it (Recommended)"**.
- 29 Nov, Arnav, multiple choice, on chunk C's pull request (#424): **"Yes, merge on green (Recommended)"**.
- 29 Nov, Arnav: "go, chunk by chunk" for S8 carried into chunk D, to start once #424 was merged. Asked at chunk D's briefing, multiple choice, where its tests check things:
  - Northstar: **"Each mistake + its MRR (Recommended)"**. One test per planted mistake; each must show up as a warning while the numbers stay as the books say. Northstar's monthly recurring revenue is also checked against the sample's own month-by-month sheet.
  - The $500 refund taken twice, which the engine couldn't spot yet: **"Add that check now (Recommended)"**. A new warning: a Stripe refund that also shows up as its own payment out of the bank within 10 days. It is flagged and still counted, like look-alikes; the practice company has no such case, so none of its numbers change.
  - The back-test (as of 19 May 2026, the next six months): **"Cash, money in, money out (Recommended)"**. It compares month-end cash, cash in and cash out for Base, Best and Worst, and whether reality stayed between Worst and Best; a test checks the report.
  - The rule tests: **"The core five (Recommended)"**:
    1. a cost paid today never makes runway longer;
    2. more cash never makes it shorter;
    3. the 20%/10% caps always hold;
    4. Best is never below Base, and Base never below Worst;
    5. non-dollar rows never change a total.
- 29 Nov, Arnav, multiple choice, after the rule tests found Base above Best (or below Worst) when a company's last 6 months gave no growth rate but its full history did (a pre-revenue startup with one old pilot fee): **"Base falls back to full history (Recommended)"**. When the 6-month window gives no rate, Base uses the full history, as it already does under 6 months; the practice company's numbers don't change. And on the rules version: **"Yes, mark the new rules (Recommended)"**.
- 29 Nov, Arnav, multiple choice, after chunk D's code review (standards and spec):
  - the small fixes: **"Fix them all first (Recommended)"**: the tidy-ups, stronger "non-dollar rows" and "cost paid today" rule tests, the answer key sorting refunds as the engine does, the practice saved run marked with the new rules version, and the back-test page's wording;
  - Northstar's first receivables line, the one broken amount no warning names: **"Leave it, written down (Recommended)"**; catching it needs each account's starting balance from QuickBooks, connector work for later;
  - the one-sided $25,000 transfer into Chase (28 Jul 2026): **"Note it for later (Recommended)"**, to decide with the bank cross-check;
  - cash below zero: **"\"Out of cash now\" is enough (Recommended)"**; S13 turns it into the founder's alert.
- 29 Nov, Arnav, multiple choice, the local leak check with Docker off before sending chunk D: **"Send without it (Recommended)"** (GitHub's own check runs on the pull request).
- 30 Nov, Arnav, multiple choice, on chunk D's pull request (#425): **"Yes, merge it (Recommended)"**.
- 30 Nov, Arnav: "Go chunk e" (his go for chunk E: matching Stripe and QuickBooks, S8.6, and the read API, S8.7).
- 30 Nov, Arnav, multiple choice, on the parked S8 engine-core and S6/S7 connectors branches, both on `main` now: **"Close both and delete them (Recommended)"**. Done 30 Nov: drafts #379 and #378 closed with a note on where their code went, `parked/s8-engine-core` and `parked/s6-s7-connectors` deleted. `parked/s11-ai-cfo` (S11) and `parked/s2-6-prototype` (S2.6) stay.
- 30 Nov, Arnav, multiple choice, at chunk E's briefing:
  - where to build it: **"A fresh session (Recommended)"** (lesson E06; the chunk D session was long);
  - where its tests check things: **"Answer key, Northstar, database (Recommended)"**: the Stripe and QuickBooks matching against the answer key to the cent, Northstar's Atlas gap explained, the read functions on a pretend database, and GitHub's throwaway database proving each founder only ever sees their own company;
  - the "more than 10% apart" item (S8.6.2): **"Record it now, alert in S13 (Recommended)"**: the engine saves the gap and its reason with every run; S13 turns it into the founder's item;
  - changes Stripe or QuickBooks push during the day (chunk C's "Left open"): **"Yes, with the 2-minute wait (Recommended)"**: they re-run the engine too, everything arriving within 2 minutes gathered into one run.
- 30 Nov, Arnav, multiple choice, at the start of chunk E's build:
  - how a run started by a change from Stripe or QuickBooks is labelled: **"Its own label (Recommended)"**: its own trigger, so these runs can be told apart from nightly ones (a small database change, CI's throwaway database first, his OK before the cloud);
  - opening a number to see the rows behind it: **"One page at a time (Recommended)"**: the database hands back one page of rows at a time (a small read-only database addition, CI first, his OK before the cloud);
  - two more test seams: **"Yes, both (Recommended)"**: on the practice company every number leads to its own rows or to the numbers it is made from; a change sent by Stripe or QuickBooks asks for a new engine run.
- 30 Nov, Arnav, multiple choice, after chunk E's code review (standards and spec):
  - the small fixes: **"Fix them all first (Recommended)"**: Stripe's figure uses the plan's price even when its price record is marked deleted, as the answer key does; one month-counting helper instead of two; the "how to add a number" steps name the numbers it is made from; clearer names in the drill-down;
  - the answer key never sees a non-zero gap reason (the practice company has none): **"Keep it, written down (Recommended)"**: every reason is checked on small made-up companies with hand-worked figures and on Northstar from the Drive files; planting a gap in the practice company would change its numbers and the key the owner still signs off;
  - the database change for the new label sits in a later commit than the code that uses it: **"Leave it, noted (Recommended)"**: it all merges as one pull request; said so in it.
- 30 Nov, Arnav, the local leak check with Docker off before sending chunk E: **"Send without it (Recommended)"**.
- 30 Nov, Arnav, on chunk E's pull request (#426): "Yes, merge on green".
- 30 Nov, Arnav, on chunk E's migration (`engine_reads`): "Yes, apply it to the cloud once main is green". And: "After this lets do chunk f".
- 30 Nov, Arnav, multiple choice: the follow-up that renames the migration to the cloud's version (#427) **"Yes, merge on green (Recommended)"**; where chunk F is built **"A fresh session (Recommended)"** (lesson E06).
- 30 Nov, Arnav, multiple choice, at chunk F's briefing (S8.8.1–S8.8.7; order: evidence counts and honest states, then insights, good news and AI and cloud spend, then the hire input, then the track record):
  - where its tests check things: **"Answer key + made-up cases (Recommended)"**: the practice company's new facts match the answer key to the cent; small made-up companies cover planted movers, planted AI and cloud vendors, each honest state and the four hire cases; the counts behind each number are checked on a pretend database;
  - how the track record judges a past forecast (S8.8.1): **"Real cash 3 months on (Recommended)"**: each month-end call's projected bank balance 3 months later against the real one, a hit within 10%, replayed over the loaded months so it shows from day one. This replaces "runway calls within one month" in the S8.8.1 block and the S2.6.18 panel's label ("Cash calls within 10%: N of M");
  - where the facts are kept: **"With the run's numbers (Recommended)"**: more result rows in each saved run, checked by the answer key; no database change;
  - the AI and cloud vendor group (S8.8.6): **"The five plus common ones (Recommended)"**: OpenAI, Anthropic, AWS, Google Cloud, Azure and a short written list of common ones, matched by the vendor's QuickBooks name, the list in rules.md;
  - a hire whose start month has passed (S8.8.7): **"Count it from next month (Recommended)"**: added from the first forecast month (runway can only get shorter), with a note that it may already be in the books;
  - good-news moves (S8.8.5): **"All of them, biggest first (Recommended)"**: every positive move saved and ranked; S13 sets which become items, with Arnav;
  - the untracked `parallel-work-guide.md` in the plan folder: **"Leave it out for now"**: not mirrored into the repo with chunk F.
- 30 Nov, Arnav: "go" (his go for chunk F, as briefed).
- 30 Nov, Arnav, multiple choice, after chunk F's code review (standards and spec):
  - when a number counts as old (48 hours, ADR-0042): **"From the last sync (Recommended)"**: the reader passes the last successful sync's time; the build had counted from when the run was made;
  - the screens' practice track record (still "Runway calls within one month", by runway month): **"In S9, with you (Recommended)"**: S9 changes the panel to "Cash calls within 10%" when the screens move onto real numbers;
  - the "withheld" state nothing produces yet: **"Leave it, written down (Recommended)"**: the sprint that first hides a number adds it;
  - the tidy-ups: **"Fix the clear ones (Recommended)"**: the repeated month and vendor steps shared, the read layer takes the 6- and 12-month limits from the engine, a clearer name for the change list; no file splits;
  - Custom's own growth rates beside the hire lines: **"Keep it (Recommended)"** (Base's rates when left out; S10 builds on it);
  - the local leak check with Docker off: **"Send without it (Recommended)"**.
- 30 Nov, Arnav, on chunk F's pull request (#430): "Yes, merge on green".
- 30 Nov, Arnav: "close s8". Multiple choice, the same day:
  - is it "Move to the next sprint"?: **"Close S8, don't start S9"**;
  - on the closing change: "so this is for checking S8", then **"Check S8 first, then close"**. The check: all 39 blocks built, the five demo points met, `main` green (run 46314916161), loose ends only;
  - what the close includes: **"Close the 31 tickets (Recommended)"** and **"Add the new words (Recommended)"**;
  - **"go"**.
  - the local leak check with Docker off: **"Send without it (Recommended)"**;
  - on the closing pull request (#432): **"Yes, merge on green"**.

#### Done after "go"

- **29 Nov, set-up.** S7 is still being finished by another session in the main checkout (chunk F as #419, a payout-links branch after it), so S8 is built in its own worktree, `stratiqai-v1-s8`, branch `s8-a-engine-core` from `main` (f5d9c7d, CI green). The Matt Pocock skills set-up files (`docs/agents/`, the CLAUDE.md block) moved there from the S7 checkout, so they can't land in an S7 pull request.

- **29 Nov, chunk A · the engine core comes back** (S8.1.1, S8.1.2, S8.1.4, S8.2.1–S8.2.6, S8.5.1). Branch `s8-a-engine-core`. Restored from `parked/s8-engine-core`, 14 files, byte-identical to the parked branch. Checked against the real tables: every field the engine reads is a column of its table (after S5.2 and S7); the tables add only `synced_at` and `is_non_usd`. S7's payout links (chunk G, #420) write `record_links` in the engine's `RecordLink` shape. The golden test matches the answer key on 1,500 of its 2,162 rows; the other 662 are runway and the forecast (S8.3, chunk B) and the revenue check and Stripe-style MRR (S8.6, chunk E). `/code-review` (two reviewers, standards and spec) found no breach of the engine rules; after Arnav's choices: the P&L check now also compares net income with QuickBooks' own line (test first; it matches on all 24 practice months), the core is exported from `@stratiq/engine` with a test through it, and `docs/engine/README.md` has the principles (inputs, determinism, versions, how to add a metric). 66 engine tests; format, lint, typecheck and every unit test green locally. On the way: the restored files went into the skills set-up commit by mistake and were moved back before anything was pushed (lesson **E33**). The skills set-up went to its own branch, `chore-agent-skills`: **merged 29 Nov, [#422](https://github.com/ARNAV2684/StratiqAI/pull/422)**, CI green (9 min 26 s). Chunk A is [#421](https://github.com/ARNAV2684/StratiqAI/pull/421): its first CI run failed before any test, when GitHub's throwaway database couldn't start (the image registry answered "Rate exceeded", then a port was taken); `main` was green on every run that day and #422 passed the same step 3 seconds later, so the job was re-run once (E27, E28). Arnav: "Yes, merge on green" (29 Nov). The repo doesn't allow GitHub's auto-merge, so the main session merges by hand once the re-run is green. The re-run passed (15 min 47 s): **merged 29 Nov, [#421](https://github.com/ARNAV2684/StratiqAI/pull/421)** (eeff3ea). `main` green after #422 (e4e9835); its run after #421 was still going when chunk B started. Chunk A is done.

- **29 Nov, chunk B · runway and the 24-month forecast** (S8.3.1–S8.3.6). Branch `s8-b-runway-forecast`, in a fresh session (E06), built test-first at the two seams Arnav chose. A new module, `packages/engine/src/forecast.ts`, runs on every engine run and is also exported on its own (`computeForecast`). It gives:
  - current runway (cash ÷ the 6 latest months' average Net Cash Burn, rounded down; "not burning cash" at zero or below);
  - growth over the 3-month, 6-month and full-history windows;
  - Base, Best and Worst, each naming the window behind its rates (ADR-0054);
  - the 20%/10% caps, flagged per month;
  - the starting values and the financing inside them;
  - the 24-month roll-forward, with only the days left of the month under way taken from cash;
  - projected runway (zero counts, ADR-0053), "more than 24 months" or "out of cash now", the lowest balance and the cash-flow-positive month;
  - the confidence labels.

  **Tests:**
  - The golden test matches every runway and forecast row of the answer key to the cent: 2,111 of its 2,162 rows, up from 1,500. It now fails if any row is missing other than S8.6's revenue check and Stripe-style MRR.
  - Arnav's edge cases each have a test: the caps at months 12 and 13, cash exactly at zero, out of cash already, the month under way, and under 6 months. Cash that dips and recovers, a window tie and no history were added after the review.

  **`/code-review`** used two reviewers, one on standards and one on the spec:
  - It found the answer key's calculator rounding a half-cent the other way in one case the practice company never reaches. Fixed on Arnav's word; the key regenerates unchanged.
  - It found that "no history and no cash" was unsettled. Arnav chose "Show no runway yet", now in rules.md.
  - It found small tidy-ups (named caps, two missing tests, the progress page). Fixed.

  Two clarifying sentences went into rules.md §11 (the window named on a tie; no forecast without a finished month). No number changed, so the rules version stays. 89 engine tests; format, lint, typecheck, every unit test and the import walls are green locally. The local leak check was skipped with Docker off (Arnav: "Send without it"). Arnav: "Yes, merge on green" (29 Nov). CI green (16 min 8 s): **merged 29 Nov, [#423](https://github.com/ARNAV2684/StratiqAI/pull/423)** (e0a656c). `main` green after it (run 46270200786, 11 min 32 s). Chunk B is done.

- **29 Nov, chunk C · saved runs** (S8.4.1–S8.4.5, S8.1.3). Built in the chunk B session on Arnav's "Build it here now", in its own worktree `stratiqai-v1-s8c`, branch `s8-c-saved-runs`, test-first at his three seams ("Answer key, database, job").
  - **Filed by ID, name shown:** keyed results carry their row's ID (`expense_by_vendor:qb:vendor:56`) and a `label` with the name. The answer key changed first: its 2,162 values are identical. The practice run and its two screens read the label, so what they show is unchanged.
  - **The tables:** `engine_runs`, `engine_results`, `result_sources`.
    - Never changed or deleted; only removing a company takes its runs.
    - `save_engine_run` saves a run whole or not at all (server key only).
    - `latest_engine_run` is the newest run that succeeded, so a failure keeps the last good one.
    - Members read their own company's runs; staff only with break-glass access.
    - Tested by pgTAP 0016 and the 0011 sweep on CI's database, then added to the StratiqAI staging database on Arnav's "Yes, once it passes" (version 20261129155229). Its follow-up (deletes refused, two indexes the performance advisor asked for) followed after CI, on Arnav's "Yes, apply it" (version 20261129162410), once the app's own safety check had stopped the first try because it removes two indexes.
  - **The loader** (S8.1.3) reads each cleaned table with only the fields the metric map lists. On the practice company it gives exactly the golden test's numbers.
  - **The run job** (S8.4.4, S8.4.5) runs after every successful sync: first load, nightly and "Refresh now" (Arnav: "Yes, straight away"). A night's two syncs are gathered for 2 minutes ("Keep the 2-minute wait").
    - A failure is saved with where it failed, never an error's own text. A run the database refuses is saved as failed after the last retry ("Save it as a failed run"). The High item comes in S13 ("Record it now, alert in S13").
    - Numbers worked out from other numbers are traced through their parent numbers ("Through their parent numbers"; the drill-down is S8.7.2).
  - **`/code-review`** (standards and spec) found the fixes above; Arnav: "Fix them first".
  - **On the way:**
    - Lesson **E34**: the pre-push command skipped the scripts' own tests.
    - Lesson **E35**: chained commits put a rename in the wrong commit; caught before pushing and fixed forward.
    - The app's TypeScript target was raised to the repo's ES2022, because the app's jobs now reach the engine's BigInt maths.
    - Arnav: no preview in any S8 chunk; GitHub's checks are watched automatically (now a rule in `08` and `CLAUDE.md`).
  - Arnav: "Yes, merge on green" (29 Nov). CI green (13 min 18 s): **merged 29 Nov, [#424](https://github.com/ARNAV2684/StratiqAI/pull/424)** (730d348). `main` green after it (run 46285230167, 13 min 31 s). Chunk C is done.

- **29 Nov, chunk D · the tests that prove the engine** (S8.5.2–S8.5.4, and a rule fix in S8.3.5). Built in a fresh worktree `stratiqai-v1-s8d`, branch `s8-d-proving-tests`, from `main` after #424 (main green after it, run 46285230167). Test-first at Arnav's four seams.
  - **Northstar** (S8.5.2, "Each mistake + its MRR").
    - `fixtures/northstar/`: the Drive sample data copied in (`source/`, never edited), built by `pnpm fixtures:northstar` into cleaned rows in the practice company's shape (`canonical/`). A test rebuilds them byte for byte.
    - The builder pairs QuickBooks' one-sided export into transactions and rebuilds what it leaves out (184 of 871 lines, each marked). Its choices are in `fixtures/northstar/notes.md`.
    - What the tests find:
      - 56 of the 58 broken amounts are broken running balances. Revenue's first line is caught by the profit and loss tie-out. A/R's first line has nothing earlier to check against ("Leave it, written down").
      - The Apple Store and SaaS North double payments and the failed $3,500 Blue Peak payment are look-alikes, still counted.
      - Cash is below zero from March 2026: "out of cash now".
      - MRR and its movements equal the sample's own sheet in all 12 months.
    - Found on the way: two AWS charges a day apart (flagged, as they should be), a one-sided $25,000 transfer into Chase ("Note it for later"), a $5,000 customer payment with no invoice, and Atlas's upgrade missing from its subscription.
  - **A new check, possible double refunds** (rules.md §14, "Add that check now"): a Stripe refund that a bank payment out of exactly its amount, at most 10 days away, repeats. Flagged and still counted. It flags Northstar's $500. The answer key works it out on its own; the practice company has none, so its numbers don't move.
  - **The back-test** (S8.5.3, "Cash, money in, money out"): `computeBacktest` and `docs/engine/backtest.md`, as of 19 May 2026.
    - Base was 6% off on month-end cash.
    - It understated runway: April 2027 then, November 2027 now, because spending grew less than the cost window assumed.
    - Best's full-history revenue rate overshot by 102%.
    - 3 of 6 months ended between Worst and Best.
    - A test keeps the page's tables equal to the engine.
  - **The rule tests** (S8.5.4, "The core five"): fast-check, 5,200 made-up companies on every test run (about 2.6 s), in CI's `pnpm test`.
    - They found that Base could sit above Best, or below Worst, when a company's last 6 months gave no growth rate.
    - Fixed on Arnav's "Base falls back to full history". The rules version is now `2026.11.29-1` ("Yes, mark the new rules"). No practice number changed.
  - **`/code-review`** (standards and spec, origin/main, S8.5.2–S8.5.4): on Arnav's "Fix them all first":
    - one Stripe-row filter;
    - a clearer builder;
    - rounding in the test helpers;
    - the answer key's refund order;
    - stronger rule tests for foreign rows and a cost paid today;
    - the practice run marked with the new rules;
    - the back-test page's wording.
  - **Checks:** 128 engine tests. Format, lint, typecheck, every test (`--concurrency=2`), the scripts' tests and the import walls are green locally. The local leak check was skipped with Docker off ("Send without it").
  - **On the way:** lesson **E36** (the worktree was made before main's run finished), **E37** (the pre-push run ran out of memory; rerun two at a time), **E38** (one commit staged and committed in one command).
  - **[#425](https://github.com/ARNAV2684/StratiqAI/pull/425).**
    - Its first CI run (46293393519) failed: the cap rule test took 7.3 s on GitHub's runner, over the test runner's 5-second default per test. Locally it takes 0.5 s.
    - The rule-test file now allows 60 s per test (lesson **E39**). Not a re-run: the limit was the cause, and the log names it.
  - The next run passed (46293842195, 16 min 7 s). Arnav: "Yes, merge it" (30 Nov): **merged 30 Nov, [#425](https://github.com/ARNAV2684/StratiqAI/pull/425)** (dcba6a2). `main` green after it (run 46296853655, 11 min 40 s). Chunk D is done.

- **30 Nov, chunk E · matching Stripe and QuickBooks, and the read API** (S8.6.1–S8.6.3, S8.7.1–S8.7.3, and chunk C's "Left open" on changes during the day). Built in a fresh worktree `stratiqai-v1-s8e`, branch `s8-e-matching-read-api`, from `main` after #425 (main green, run 46296853655). Test-first at Arnav's seams ("Answer key, Northstar, database"; "Yes, both").
  - **Our MRR against Stripe's** (S8.6.1): Stripe-style MRR on the as-of date, and every cent of the gap to ours split per subscription into its reason. The reasons are a discount, a price that differs from the last invoice, no invoice yet, or a subscription Stripe no longer counts. The parts add up to the gap; rules.md §12 now says exactly how.
    - The practice company matches Stripe ($17,200).
    - Northstar: Atlas Robotics −$600 ($2,400 paid against the $1,800 Growth plan) and Delta Commerce +$500 ($1,300 against $1,800).
  - **Revenue against QuickBooks'** (S8.6.2): per finished month, the gap, a warning over 10%, and its reason, saved with every run ("Record it now, alert in S13"). On the practice company, August 2025 is one-off charges and November 2025 is an annual plan.
  - **The plain-English page** (S8.6.3): `docs/engine/differences.md`.
  - **The golden test** matches every one of the answer key's 2,164 rows and leaves none out. The key gained one row, `stripe_mrr_gap`, and works the gap's parts out on its own.
  - **Every number leads to its rows** ("Yes, both"): a new engine module names the numbers each figure is made from. On the practice company and Northstar, every non-zero number reaches source rows.
  - **The read API** (S8.7.1, S8.7.2): `@stratiq/db/engine-runs`. It gives the latest run, a number, a series, Base/Best/Worst, keyed numbers, and the drill-down: the numbers a figure is made from, and one page of its rows at a time ("One page at a time"). Tested on a pretend database holding the practice run.
  - **Scoped by company** (S8.7.3): every read names the company, and the page function runs with the caller's rights. pgTAP `0017_engine_reads` proves a founder only ever reads their own company.
  - **Changes during the day:** a Stripe webhook rebuild and a QuickBooks change notification each ask for an engine run, gathered for 2 minutes and labelled `webhook` ("Yes, with the 2-minute wait", "Its own label").
  - **The migration** `engine_reads` (the paging function and the new label) ran on CI's throwaway database first, then went to the StratiqAI staging database once `main` was green (run 46304523702), on Arnav's "Yes, apply it to the cloud once main is green". The cloud's version is 20261129201805, and the file now carries it. The types regenerated from the cloud match the repo's. The security advisors show nothing new.
  - **`/code-review`** (standards and spec): fixed on Arnav's "Fix them all first":
    - Stripe's figure uses the plan's price even when its record is marked deleted;
    - one month helper instead of two;
    - the "how to add a number" step for parents;
    - clearer drill-down names.

    The answer key never sees a non-zero gap reason ("Keep it, written down"). The label's database check comes in a later commit than its code ("Leave it, noted").
  - **Checks:** 155 engine tests. Format, lint, typecheck, every test (`--concurrency=2`), the scripts' tests and the import walls are green locally. The local leak check was skipped with Docker off ("Send without it").
  - **[#426](https://github.com/ARNAV2684/StratiqAI/pull/426).** CI green on its last commit (run 46303380212, 11 min 13 s; the leak scan and the database tests included). Arnav: "Yes, merge on green" (30 Nov): **merged 30 Nov, [#426](https://github.com/ARNAV2684/StratiqAI/pull/426)** (f424dd0). `main` green after it (run 46304523702, 11 min 10 s). The migration's cloud version and log followed in [#427](https://github.com/ARNAV2684/StratiqAI/pull/427): CI green (run 46305896344, 15 min 18 s), merged 30 Nov on Arnav's "Yes, merge on green" (c06d27f). Chunk E is done.

- **30 Nov, chunk F · the competitor-study facts** (S8.8.1–S8.8.7). Built in a fresh worktree `stratiqai-v1-s8f`, branch `s8-f-competitor-facts`, from `main` at c06d27f (main green, run 46307444880), test-first at Arnav's seams ("Answer key + made-up cases"). The rules came first: rules.md sections 15–20. Every fact is saved as more result rows in each run ("With the run's numbers"), so the database didn't change.
  - **Evidence counts** (S8.8.2): the read API's `evidenceCounts` follows a number's parents down to their rows and counts the QuickBooks rows, Stripe rows and Stripe invoices behind it; `runEvidence` gives the same over the whole run for Home's trust line. On the practice run: 543 QuickBooks rows and 217 Stripe rows.
  - **Honest states** (S8.8.3): `resultStatus` gives final, open month, estimated or not enough history, the forecast's confidence and how old the data is (stale 48 hours after the last sync, ADR-0042), a test per state.
  - **Insights** (S8.8.4): spending (October against September, by vendor) and revenue (November so far against October, by customer, in flight), each with its total, change, share and top 4 movers. On the practice company the revenue movers are Cobalt and Ion, the two planted cancellations.
  - **Good news** (S8.8.5): every plan growing, cost falling and annual plan bringing cash forward, ranked ("All of them, biggest first"). On the practice company: four vendors whose cost fell in October.
  - **AI and cloud spend** (S8.8.6): vendors grouped by name, as whole words, from the list in rules.md section 17 ("The five plus common ones"). The practice company has none, so its monthly totals are zero; planted vendors are tested on a made-up company.
  - **The hire input** (S8.8.7): `computeCustomForecast`, Custom's trial run with hire lines, never grown or capped; a past start counts from month 1 and is marked ("Count it from next month"); one after month 24 changes nothing. Custom's own rates stay beside it ("Keep it"). Hand-worked tests: one hire, two hires, a past start, a start beyond 24 months, growth, the month under way.
  - **The track record** (S8.8.1): Base replayed at each past month-end, its cash three months on against the bank, a hit within 10% ("Real cash 3 months on"). The practice company: **18 hits of 21 calls**; the three misses are its first three months, on one to three months of history. Method: `docs/engine/track-record.md`.
  - **The golden test** matches every one of the answer key's 2,305 rows (141 new, worked out by the key on its own) and leaves none out. No existing number changed, so the rules version stays `2026.11.29-1`.
  - **`/code-review`** (standards and spec): fixed on Arnav's word: data counts as old from the last sync, not from when the run was made ("From the last sync"); the clear tidy-ups ("Fix the clear ones"). Left, on his word: the screens' practice track record ("In S9, with you"), the "withheld" state ("Leave it, written down").
  - **Checks:** 176 engine tests. Format, lint, typecheck, every test (`--concurrency=2`), the scripts' tests and the import walls are green locally. The local leak check was skipped with Docker off ("Send without it").
  - **[#430](https://github.com/ARNAV2684/StratiqAI/pull/430).** CI green on its last commit (run 46313605132, 13 min 13 s; the leak scan and the database tests included). Arnav: "Yes, merge on green" (30 Nov): **merged 30 Nov, [#430](https://github.com/ARNAV2684/StratiqAI/pull/430)** (1bf3d1e). `main` green after it (run 46314916161, 17 min 35 s). Chunk F is done.

- **30 Nov, closing S8** (Arnav: "close s8", "Check S8 first, then close", "go"). The check changed nothing: all 39 blocks are built, the five demo points are met, `main` is green. The closing change, branch `s8-close` from `main` at 1bf3d1e, in its own worktree `stratiqai-v1-s8close`: the plan copy and PROGRESS brought up to date, and the word list (`docs/design/vocabulary.md`) gained Stripe-style MRR and its gap reasons, track record, cash call, good news, possible double refund and back-test ("Add the new words"). Once it merges, S8's 31 block issues are closed with a note naming where each was built, and the `parked` label comes off ("Close the 31 tickets"). Local checks green; the local leak check skipped with Docker off ("Send without it"). [#432](https://github.com/ARNAV2684/StratiqAI/pull/432): CI green (15 min 18 s), merged 30 Nov on Arnav's "Yes, merge on green" (a5d1b73); `main` green after it (run 46384446478, 14 min 55 s). The 31 issues (#212–#242) closed with their notes, none left with `parked`. **S8 closed 30 Nov.** S9 not started.

#### Left open

- ~~**From chunk C:** Stripe webhook rebuilds don't ask for an engine run; QuickBooks' webhook syncs are saved as `refresh`.~~ **Done in chunk E** (Arnav, 30 Nov: "Yes, with the 2-minute wait", "Its own label"): both ask for a run labelled `webhook`.
- **From chunk E:**
  - ~~The migration goes to the cloud on Arnav's OK.~~ **Done 30 Nov** (version 20261129201805).
  - The answer key never sees a non-zero Stripe gap reason (the practice company has none): "Keep it, written down". Each reason is checked on made-up companies and on Northstar.
  - The over-10% revenue gap and the Stripe gaps are saved; the founder's Medium item is S13's.
  - Mapping the read API onto the screens' `RunReader`, with the run facts, waits for S8.8 (chunk F) and S9.
  - Which numbers a figure is made from is written by hand in `src/lineage.ts`, beside the metric map's `derived_from`. A test catches a figure that leads nowhere.
  - ~~The vocabulary page doesn't name "Stripe-style MRR" or the four gap reasons yet.~~ **Done at the close** ("Add the new words").

- **From chunk F:**
  - The screens' practice data still shows the old track record ("Runway calls within one month", by runway month). S9 changes the panel to "Cash calls within 10%", by cash, with Arnav ("In S9, with you").
  - Mapping the facts onto the screens' `RunFacts` (`RunReader`) is S9's (S9.6). The practice company has no AI or cloud vendor ("Cloudharbor Hosting" isn't on the list), so its real AI and cloud spend is zero where the mock shows Cloudharbor.
  - The "withheld" state is produced by nothing yet ("Leave it, written down"); the sprint that first hides a number adds it.
  - The practice company has no plan growing in November and no annual plan paid in October, so those two good-news kinds are checked only on made-up companies, as are AI and cloud vendors.
  - Which metrics count as "not enough history" when unavailable is a short list in the read API; a new metric that needs history must be added to it.
  - ~~The vocabulary page doesn't name "track record", "cash call" or "good news" yet.~~ **Done at the close** ("Add the new words").
- ~~**Results keyed by name**~~ **Done in chunk C** (Arnav, 29 Nov: "By ID, name shown"). Was: keyed rows carry the customer's, vendor's or category's name (`mrr_by_customer:Keystone Ops`), and the answer key does the same. Two with the same name would overwrite each other in the golden test, and in `engine_results` and the drill-down. To settle before chunk C saves results.
- **The review's judgement calls**, left as they are in the restored code: small repeated filters and sorts, three spellings of "no vendor", two fallbacks that treat an unknown account as operating, an unused `windowDays` setting on the look-alike check. To tidy when a later chunk touches those files.
- ~~**Northstar's series**~~ **Done in chunk D**: Northstar's MRR equals the sample's own sheet in all 12 months (S8.5.2).
- **From chunk D:**
  - A/R's first broken line on Northstar has no warning (Arnav: "Leave it, written down"). Checking first lines needs each account's starting balance from QuickBooks, which is connector work for later.
  - The one-sided $25,000 transfer into Chase (Arnav: "Note it for later") is to decide with the bank cross-check.
  - The new double-refund warning's severity (Low, Medium or High) is S13's to set, with Arnav.
  - ~~The vocabulary page doesn't name "possible double refund" or "back-test" yet.~~ **Done at the close** ("Add the new words").
- ~~**The parked branch and its draft PR**~~ **Done 30 Nov** (Arnav: "Close both and delete them"): #379 closed, `parked/s8-engine-core` deleted; `parked/s11-ai-cfo` stays for S11.
- ~~**The block issues** (#212–#242) stay open; several still carry the `parked` label.~~ **Closed at the close** ("Close the 31 tickets"), each with a note naming its chunk and pull request; the `parked` label removed.
