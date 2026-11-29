> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S09-dashboard-on-real-numbers.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S9 · Dashboard on real numbers

[Master plan](../README.md) · [All sprints](README.md) · previous: [S8](S08-engine-v1-one-set-of-numbers.md) · next: [S10](S10-scenarios-and-financial-memory.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The dashboard on real numbers: Nova's screens (ported in S2) now read the saved engine run. Every number can be clicked to see the rows behind it, and matches Stripe and QuickBooks or explains why not.

## Where it stands (30 Nov 2026)

Not started. **Briefed on 30 Nov**, after S8 chunk E merged (#426): see the walk section at the end of this page. It's waiting for Arnav's go.
- What S9 needs first is in place: S2 is closed (its checks are parked), and S8 chunks A–E are on `main` with the read API.
- S8 chunk F (S8.8) runs in its own session. S9.6 waits for it.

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

## The walk: briefing, Arnav's words, what was done

### S9 · Dashboard on real numbers — briefing (30 Nov 2026)

#### In one line

Nova's screens stop showing the practice company's made-up numbers and show the founder's own saved numbers instead. Every number can be clicked to see the QuickBooks or Stripe rows behind it.

#### What this sprint delivers

When S9 is done, a founder signs in and sees Home, Cash & runway, Revenue and Spending filled from their latest saved engine run. Any number can be clicked to open the rows behind it. The date range and "compare to previous period" work everywhere, a privacy toggle blurs every number for screen sharing, and it all works on a phone.

This is the first time StratiqAI shows a real company its real numbers. Everything after it (scenarios, Nova's answers, the morning email) points back to these screens.

#### What already exists

- **Nova's screens** (ported in S2, PRs #396 and #397), in `apps/app/src/app/(app)/`:
  - `command` (Home)
  - `forecast` (Cash & runway)
  - `health-check`, `revenue`, `spending`
  - `alerts`, `lab`, `memory`, `report`, `connections`
  - the rail and top bar (`nova-shell.tsx`), including a ⌘K handler and a "Practice numbers" mark.
- **How screens get numbers today:** the `(app)` layout hands every screen one saved run (`run-context.tsx`, `useRun()`). Today that run is always the practice run from `packages/mock-run`. Screens only look numbers up; they never calculate (rule 6, E18).
- **The real saved runs** (S8 chunk C, #424) and the read API (S8 chunk E, #426), in `packages/db/src/engine-runs/read.ts`:
  - the latest run;
  - a number;
  - a series;
  - Base/Best/Worst;
  - keyed rows;
  - the drill-down to source rows, one page at a time.
- **The plan was always this swap:** `docs/engine/saved-run-contract.md` says a "Supabase reader" replaces the practice reader with the same one method (`latest(companyId)`), so no screen has to change.
- **Not built:** everything in S9.1–S9.6.

#### How it works (simple words)

1. **A real reader.** We add a second reader next to the practice one. It fetches the company's latest successful saved run and hands it to the screens in the same shape they already read. Screens don't change; only where the numbers come from changes.
2. **Then each screen is checked against that run.** Every card, chart and table must match the saved run exactly. Where our number differs from Stripe's or QuickBooks', the screen shows the reason S8.6 saved.
3. **Then the drill-down.** Clicking a number asks the read API for the rows behind it, a page at a time. Numbers made from other numbers follow the chain back to their rows (Arnav's "Through their parent numbers", S8 chunk C).
4. **Then the finishing:** honest states, phone, accessibility, speed and analytics.

#### The chunks, in order

Every block on this page is in exactly one chunk (lesson E31).

| Chunk | What | Blocks | On screen? |
|---|---|---|---|
| **A** · Real numbers in | The real reader in `apps/app`; the layout chooses the founder's latest successful run, or the practice run for the practice company; "data as of … · last synced …" everywhere; the practice/test banner; the "no run yet" and "last run failed" states | S9.4.3, S9.1.5, part of S9.5.1 | Little changes on screen. Shown running |
| **B** · The shell, for real | Rail and top bar wired to routes and roles; date range presets and "compare to previous period", kept in the link; ⌘K search over pages, metrics, customers, vendors and questions; the privacy blur | S9.1.1–S9.1.4 | Yes: Arnav directs |
| **C** · Home | Metric cards (cash, projected runway with current beside it, Net Cash Burn, MRR); the 24-month chart with the Best/Worst band and the zero line; the Action required preview (an honest "nothing yet" until S13); the "explain" pattern on every card; the "Ask about this" link (it opens Nova pre-filled; S11 wires the answer) | S9.2.2–S9.2.4, S9.4.1, S9.4.2 (link only) | Yes: Arnav directs |
| **D** · The rooms | Cash & runway, Revenue (with the "why we differ from Stripe" note) and Spending, all from the run | S9.3.1–S9.3.3 | Yes: Arnav directs |
| **E** · The drill-down | The drawer and the full table behind any number: search, filter, export to CSV | S9.3.4 | Yes: Arnav directs |
| **F** · Quality | Empty, loading, partial and error states on every page; phone layout; accessibility and keyboard; a speed budget with 24 months of data; analytics events without money values | S9.5.1–S9.5.5 | Yes |
| **G** · After S8 F merges | "Since yesterday" on Home (needs a saved run-to-run diff); trust line, honest states, insight cards, "just landed", the statement table, the runway danger line, the AI and cloud spend panel; the vendor-logo decision | S9.2.1, S9.6.1–S9.6.8 | Yes: Arnav directs |
| **H** · The first-look test | Repeat S2's first-look test on real numbers, including whether founders read the honest states right | S9.5.6, S9.6.9 | With founders |

#### Running beside S8 chunk F (no overlap)

Following `../parallel-work-guide.md`:
- **S9 edits only** `apps/app` (but not onboarding, which parked S4 holds) and `packages/ui`.
- **It reads but never edits** the read API (`packages/db/src/engine-runs/`), the run contract (`packages/mock-run/`) and the engine. S8 chunk F owns those until it merges.
- **If S9 needs a new kind of read** (the "since yesterday" diff, for example), that waits for chunk G, after F merges.
- **No database tables in S9.**

#### Flaws and loose ends (each with a recommended fix)

1. **"Since yesterday" needs a run-to-run diff, and nothing saves one yet.** Screens can't work it out themselves (rule 6). Fix: build the diff as a read next to the read API in chunk G, after F merges. S12.6.1 reuses it.
2. **"Compare to previous period" mustn't be a sum done on screen.** Fix: show the two saved numbers side by side. Any "% change" comes only from a number the engine saved. If one is missing, it's added on the engine side after F, not on screen.
3. **The Action required preview (S9.2.4) points at S13, which isn't built.** Fix: an honest empty state now; S13 fills it.
4. **"Ask about this" (S9.4.2) needs S11.** Fix: build the link and the pre-filled question now; S11 wires the answer.
5. **Parked S4 (#402) also edits `packages/ui/src/nova/pieces.tsx`.** Fix: S9 avoids that file where it can. Whichever lands second takes the other's change with a merge commit (E25).
6. **S2's checks are still parked** (the manual test list, the founder test, 55 issues). Fix: chunk H redoes the founder test on real numbers. The manual list stays parked unless Arnav wants it first.

#### What Arnav needs to decide or provide

- **"go"**, naming the chunk (start with A).
- **Where to build it:** a fresh session in its own worktree (lesson E06; this session is long).
- **What a real company sees before its first run finishes:** an honest "we're still reading your books" screen, or the practice numbers with the banner.
- **Whether S11's AI-brain lane runs beside S9:** it needs an Anthropic API key.
- **His direction on the look** for chunks B–G, screen by screen (08, rule 4).
- **Founders for the first-look test** (chunk H).

#### Recommended next step

Chunk A in a fresh session. It changes where the numbers come from without changing the look, so every later chunk is built and checked on real numbers.

#### Arnav's words

- 30 Nov, Arnav: "see chunk f will be handled in another session lets move ahead from s8 and plan" (S8 F in his own session; S9 briefed here).
- 30 Nov, Arnav, multiple choice, after the briefing:
  - before a new company's first numbers are ready: **"A clear "still reading" screen (Recommended)"**: an honest screen with no numbers until the real ones are ready. The practice numbers stay only for the practice company;
  - Nova's answers built at the same time: **"Dashboard only for now (Recommended)"**: S11 joins when Arnav has the AI key;
  - **"Yes, go with piece A (Recommended)"**: his go for chunk A only, in a fresh session in its own worktree, shown running, then wait before chunk B.

#### Done after "go"

- 30 Nov: chunk A handed to a fresh session in its own worktree, branched from `main` at `f424dd0` (CI green).
- 30 Nov, Arnav: "so why didi you start s9 chunk a". Then, multiple choice: **"Stop it now"**. The session was stopped before it built anything. It left only an empty worktree `stratiqai-v1-s9a` on branch `s9-a-real-numbers` at `f424dd0`: no commits, no changes, nothing pushed. Both are kept until Arnav says otherwise. **S9 has no go now** (lesson E42).
- 30 Nov, Arnav: "Yes, start S9 now", in Wave 1 (`../parallel-work-guide.md`). That opened the S9 stream only, as its own session; it is **not** a go for chunk A. The stream read the plan, then briefed Arnav again (goal and chunks A–F) and asked the chunk A go on its own question. `main` had moved to `c06d27f` (#427); the worktree waits for that run's CI to go green (E36).
- 30 Nov, Arnav, multiple choice, asked on its own (no option marked recommended): **"Yes, start piece A now"**. This is the go for **chunk A only** (S9.4.3, S9.1.5, part of S9.5.1): shown running, then wait before chunk B.
- 30 Nov, Arnav, multiple choice, the vendor-logo decision (S9.6.8): **"Initials only (Recommended)"**: a small circle with the vendor's first letters; no vendor name ever leaves our servers. No logo service, no bundled logo set. Chunk G builds it this way.
- 30 Nov, before building chunk A, reading only: real saved runs don't carry the run facts the screens read (`run.facts`: tiles, insights, trust line, actions, the danger line; S8.8 is S8 F's). The read API has no read for "the latest run failed", and the cloud has no saved runs yet (Sandbox Co has none; Practice Co has no members). Following the brief, chunk A paused and the Wave 1 main session was asked to decide how to fill the gap (proposal: an empty, honest facts set for real runs in `apps/app`, with "not ready yet" states; the failed-run state waits for a read).
- 30 Nov, the main session's answer: the practice company (by its fixed ID only, never `is_test` alone) keeps the practice run; every other company uses the real reader on the read API; no successful run → "still reading your books" with no numbers. A real run gets an empty facts set in `apps/app`, and every fact-driven piece shows an honest "not ready yet" state (never practice facts, never a crash); Arnav directs the look of those states when chunk A is shown. The real facts are wired in chunk G. `covered_from` is '' for real runs.
- 30 Nov, Arnav: "go" (chunk A, after a session restart). Then, multiple choice, the test seams for chunk A, all four: **which numbers a company gets** (practice / still reading / its own run); **saved numbers reach the screens intact**; **every page opens on real numbers** (no crash, "not ready yet" where facts are missing, no practice figures); **the "data as of · last synced" line**.
- 30 Nov, chunk A built test-first in `stratiqai-v1-s9a` (not yet committed; shown running, waiting for Arnav's direction on the look):
  - **Which run:** `apps/app/src/lib/run/company-run.ts`. The practice company (by its fixed ID) gets the practice run; every other company reads its latest successful run through the read API (the signed-in person's own client); none → no run. Saved rows are mapped one for one; an unknown case, unit or trigger is refused. Real runs carry an empty facts set.
  - **"Still reading your books"** (`run-gate.tsx`) on every page that needs numbers. Connections and Settings stay open.
  - **"Not ready yet"** (`not-ready.tsx`) wherever a page reads facts: Home (the checks line, Nova's read, the four cards, what changed and what landed), Cash Forecast (the "3 months of runway" line), Revenue, Spending, Alerts, Decision Lab, Memory, Board Report. Practice-only stories in Home's and Health Check's wording show only on the practice run. Nova's demo answers become "I can't answer questions about your numbers yet" on a real company. The intro (Wake and Boot) goes straight to the app for a company whose run has no facts.
  - **"Data as of … · Last synced …"** (S9.4.3) in the side menu and the top bar; the newest finished Stripe or QuickBooks sync, in the company's own time zone.
  - **The banner** (S9.1.5): practice numbers on the practice company and the tour; "Test company" on a test company (Sandbox Co); none on a real company.
  - **A preview with no sign-in** at `/design/real-run/<page>` and `/design/real-run/still-reading`: a made-up "Sample Co" with real-shaped numbers and no facts.
  - Tests: 4 new test files, 23 tests (the app: 129 tests, all passing); lint, typecheck and the import walls are clean.
  - 30 Nov, Arnav, multiple choice, after the screenshots: the "still reading" screen and the "Not ready yet" boxes: **"Keep them as they are"**; the banner: **"Yes, as it is"**; the welcome intro for a real company: **"Show a short version"** (a trimmed intro with no numbers: a hello from Nova and what happens next).
  - The short welcome built (`short-wake.tsx`: Nova's orb, "Your CFO messages you first.", a hello, what happens next, "Open your dashboard"; no numbers), also at `/design/real-run/welcome`. 30 Nov, Arnav, multiple choice, on its screenshot: **"Yes, keep it"**.
  - Committed `77331b7`; then a two-sided review (standards, spec). Fixed in `c1e0515`:
    - Health Check's checks read the practice months, so a real run would have listed checks that never ran. They now show "Not ready yet" there.
    - Connections' "practice books stand in" line is the practice run's alone.
    - The not-ready boxes that stand as sections are h2 (E17).
    - The practice tour shows "Data as of … · Practice numbers".
    - The preview says it is a preview on practice numbers.
  - Checks: the full `pnpm test` (11 packages and the scripts) green; the read-only browser tests (tour, accessibility, Nova gallery: 43) green; axe clean on all 12 `/design/real-run` pages (a local one-off check, since `e2e/` isn't this stream's).
  - Seen while building, for chunk D: Revenue, Health Check and the Board Report still name the practice months (October, November) in their headings and lookups, so a real company's other months would show "—" there. Chunk D (the rooms, all from the run) fixes that.

#### Left open

- **"Last run failed" state (part of S9.5.1): moved to Wave 2** (lesson E31). Arnav, 30 Nov, multiple choice (through the main session): **"Later, in Wave 2 (Recommended)"**. The read API returns successful runs only. In Wave 2 the read API (`packages/db/src/engine-runs`) moves to S9, and S9 adds an any-status read then. Until then, when the latest run failed, the screens show the last good run with no warning.
- **`covered_from` for real runs is ''.** `engine_runs` doesn't save the first day the data covers, and no screen uses it today. It comes back when a read for it exists (Wave 2 at the earliest).
- **For chunk D:** Revenue and the Board Report still name the practice months (October, November) in their headings and lookups. Health Check's checks wait behind "Not ready yet" on real runs for the same reason.
- **For chunk F:**
  - On a phone the "Data as of … · Last synced …" line shows only inside the menu: the top bar keeps it for wide screens (S9.5.2, phone layout).
  - A saved row in a case, unit or trigger the screens don't know is refused, and the page shows the app's error page: the error state is S9.5.1's, in chunk F.
  - The `/design/real-run` preview pages aren't in the CI accessibility list (`e2e/s2-checks.spec.ts`), which this stream doesn't own.
- **For the main session (S8 F owns the file):** `docs/engine/saved-run-contract.md` still says "S9 adds the Supabase reader with the same method (`latest(companyId)`)". Chunk A reads through `companyRun(source, company)` in `apps/app/src/lib/run/company-run.ts` instead, because a company may have no run yet (`RunReader.latest` must return a run). The line wants updating to match.
- **No real numbers on screen yet:** the cloud has no saved engine runs (30 Nov), so every real company (Sandbox Co today) shows "still reading your books" after chunk A. Real numbers on screen need a run in the cloud first, which is S8's side.
