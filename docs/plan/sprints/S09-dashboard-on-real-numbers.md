> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S09-dashboard-on-real-numbers.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S9 · Dashboard on real numbers

[Master plan](../README.md) · [All sprints](README.md) · previous: [S8](S08-engine-v1-one-set-of-numbers.md) · next: [S10](S10-scenarios-and-financial-memory.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The dashboard on real numbers: Nova's screens (ported in S2) now read the saved engine run. Every number can be clicked to see the rows behind it, and matches Stripe and QuickBooks or explains why not.

## Where it stands (2 Dec 2026)

In progress (Wave 2). Briefed on 30 Nov; see the walk section at the end of this page.
- **Chunks A–E merged** (#431, #437, #439, #443, #446).
- **Piece F** (quality, Wave 3's gate): merged 1 Dec as `2ec4c9d` ([#451](https://github.com/ARNAV2684/StratiqAI/pull/451)).
- **Piece G** (a real company's facts on screen): merged 2 Dec as `9b4f80c` ([#452](https://github.com/ARNAV2684/StratiqAI/pull/452)).
- **Piece H** (the first-look test): merged 2 Dec as `0b440b9` ([#453](https://github.com/ARNAV2684/StratiqAI/pull/453)): the script, tick sheet and findings sheet in `docs/design/first-look-test.md`. **The founder sessions are Arnav's and wait on founders.**
- **The follow-up** (S10's saved figures on screen: the danger line, MRR growth, lower confidence): merged 2 Dec as `03acfae` ([#455](https://github.com/ARNAV2684/StratiqAI/pull/455)).
- **S9's Wave 2 work is done** (2 Dec). The founder sessions for H are Arnav's; S9's "Done when" demo waits for the coordinator and Arnav. Nothing from Wave 3 until Arnav says so.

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
  - `main` (1bf3d1e, S8 F merged) merged into the branch; the test's pretend database gained S8 F's new `runSourceIds` read. Pushed, [#431](https://github.com/ARNAV2684/StratiqAI/pull/431); CI green (run 46316881657, 18m41s, the signed-in specs included). Merging is the main session's, after Arnav's yes (and the CHANGELOG and PROGRESS lines, just before).
  - Seen while building, for chunk D: Revenue, Health Check and the Board Report still name the practice months (October, November) in their headings and lookups, so a real company's other months would show "—" there. Chunk D (the rooms, all from the run) fixes that.
- 30 Nov, Arnav, on chunk A's merge question: **"Yes, merge it"**. Passed to the main session, which merges one PR at a time.
- 30 Nov, Arnav: **"go piece B"**. This is the go for **chunk B only** (S9.1.1–S9.1.4): shown running, Arnav directs the look, then wait before chunk C. Built in a new worktree `stratiqai-v1-s9b` on `s9-b-shell`, branched from `s9-a-real-numbers`, because #431 isn't merged yet.
- 30 Nov, Arnav, multiple choice, before building chunk B:
  - the date range: **"Top bar, 5 choices (Recommended)"**. It sits in the top bar beside search, with these choices: Last 3 months, Last 6 months, Last 12 months (the default), Year to date and All (24 months). Whole months only. "Compare to previous period" is a switch right next to it. Both are kept in the link. In chunk B the control is built and kept in the link; the cards follow it in chunks C and D. Compare shows two saved numbers side by side, never a sum on screen (flaw 2);
  - search: **"One search box (Recommended)"**. Ctrl K / ⌘K opens one search list over pages, numbers, customers and vendors, and the last line is always "Ask Nova: …", which opens Nova's chat with the words;
  - Hide numbers: **"Eye button, remembered (Recommended)"**. An eye button in the top bar blurs every number on every page in one click, and it stays on next time on the same computer;
  - roles: **"Go with every page read-only recommended option"**. Viewers see every page; the buttons that change things (connections, settings) are greyed out with "Only an Owner or Admin can change this."
- 30 Nov, Arnav, multiple choice, the test seams for chunk B, all four:
  - **the date range stays in the link** (the link changes, opening it gives the same view, moving between pages keeps it, each choice covers the right months);
  - **search finds each kind** (pages, numbers, customers and vendors from the company's own run; "Ask Nova: …" always last; Enter opens the result);
  - **every number gets hidden** (with Hide numbers on, no number on the 10 pages escapes the blur; the choice is remembered);
  - **Viewers are read-only** (every page shown; the change buttons on Connections and Settings greyed out, with the note).
- 30 Nov, chunk B built test-first in `stratiqai-v1-s9b` (not yet committed; shown running, waiting for Arnav's direction on the look):
  - **Date range and compare** (S9.1.2): `apps/app/src/lib/shell/date-range.ts`. Five choices, whole months only; the last whole month is the one before "data as of" unless its last day is in. YTD runs from January of that month's year. "Previous period" is the same number of months just before. The control (`date-range-control.tsx`) sits in the top bar on wide screens and on its own row under it below 1280px. Both choices live in the link (`?range=6m&compare=1`; the default adds nothing). Every menu link and every search result carries them. Nothing on the cards follows the range yet: chunks C and D.
  - **One search box** (S9.1.3): `lib/shell/search.ts` and `shell-search.tsx`. Ctrl K / ⌘K focuses the box in the top bar. It finds pages, 22 numbers by the names founders know (only those the run carries), customers (`mrr_by_customer`) and vendors (`expense_by_vendor`, not the "no vendor" bucket); at most 5 of each; "Ask Nova: …" always last. Only names are shown, never amounts. A customer opens Revenue, a vendor Spending (the drill-down to the rows is chunk E). Enter in an empty box still opens Nova's chat.
  - **Hide numbers** (S9.1.4): the eye button in the top bar. The choice sits in a cookie (`stratiq-hide-numbers`) that the root layout reads, so a page opened while sharing never flashes its numbers. The blur covers everything marked as a number (`.num`, `.tabular`, `.figure`, `[data-num]`) plus chart labels and tooltips. Figures inside the run's sentences are marked by a new `<Figures>` piece (`packages/ui/src/nova/figures.tsx`). Every page's figures, Nova's speech bubble and Nova's chat answers are marked; dates stay readable. The fixed choices on the Decision Lab (1–3 people, $10,000 or $15,000 each) are the app's own options and stay readable.
  - **Roles** (S9.1.1): every role sees every room. On Connections a Viewer sees "Disconnect" greyed out and no QuickBooks connect button, each with "Only an Owner or Admin can change this." "Refresh now" stays (it only reads).
  - **The top bar** made room: the search box shrinks, and "Hello, … / Data as of …" shows only on very wide screens (1536px and up). The menu always shows the data age.
  - Tests: 4 new test files at the four seams Arnav chose (date range 13, search 12, hide numbers 3 + the page-by-page check, viewers 4).
  - **Waiting on the main session:** four of Nova's pieces in `packages/ui/src/nova/pieces.tsx` print figures with no number mark: the source chips ("QuickBooks · 214 rows"), the insight movers (", −36%"), the "4 need you" count and the action and memory cards. The brief says avoid that file (parked S4, #402, edits it too), so the main session was asked first. Until then the page-by-page check fails on the practice run only (Alerts, Memory, Command Center, Revenue, Spending).
- 30 Nov, Arnav, multiple choice, after the screenshots of chunk B: the top bar **"Keep it as it is (Recommended)"**; the search list **"Keep it as it is (Recommended)"**; hidden numbers **"Blurred, as shown (Recommended)"**.
- 30 Nov, chunk B committed `3e73c32`; then a two-sided review (standards, spec). Arnav, multiple choice, on two points it raised: "Compare to previous period" on Year to date: **"Same months last year (Recommended)"** (January–October 2025 beside January–October 2026; the other choices keep the months just before them); a Member: **"Read-only, like a Viewer (Recommended)"** (as the server already works: only an Owner or Admin connects, disconnects or invites).
- 30 Nov, the review's other fixes:
  - every link inside a page keeps the date range and compare too: Command Center's buttons, Nova's answers and companion, the "still reading" screen (`useViewHref`);
  - Ctrl K shows the pages straight away, before anything is typed;
  - Settings → Team shows the invite greyed out for Viewers and Members, with the note. Its wording stays "Only an owner or admin can invite teammates.", because a CI test outside this stream checks it;
  - `<Figures>` leaves dates ("19 Nov", "7 and 16 May") and the plan's own names ("S7", "V1") readable, and a comma after a figure outside it; with its own test;
  - search uses the vocabulary's names ("Available Cash", "Cash Revenue", "Top customer concentration", "Profit and loss"); the blur uses the design token `--sq-privacy-blur`; the search list uses the `rounded-pill` radius.
  - Left as they are: the older privacy blur in the legacy kit (`packages/ui/src/privacy.tsx`, kept by ADR-0036), and "Ask Nova" in the search's last line (Nova's name, ADR-0035).
- 30 Nov, the main session approved the figure-marking edit to `packages/ui/src/nova/pieces.tsx` (it doesn't overlap S4's `ReadingBooks`). Done in the smallest form: the source chips, insight movers, "need you" count and the action and memory cards mark their figures; no logic or styling changes. **#402 also edits `pieces.tsx`; whichever lands second takes the other's change with a merge commit (E25).** The page-by-page blur test now passes on the practice run too (the app: 167 tests). Arnav, 30 Nov, asked the same question: **"Yes, edit it"**.
- 30 Nov: #431 (chunk A) merged as `70efb2b`, after `main` (`d70fbe1`, then `bbf077b`) was merged in and CI went green (run 46393578219).
- 30 Nov, a new rule from Arnav, through the main session, for Wave 2 onward: browser tests leave CI; every chunk gives him a numbered "Test it yourself" list in everyday words, when it is shown and again in its PR, and nothing merges until he has run it. Chunk B's PR still runs today's CI; its list is below anyway.
- **Chunk B · Test it yourself** (on the practice tour, `localhost:3000/design/app/command`):
  1. Press Ctrl K. A list of the pages opens under the search box.
  2. Type "cash". You see the Cash Forecast page and numbers like Available Cash and Net Cash Burn, with "Ask Nova: “cash”" as the last line.
  3. Type "juniper". The customer Juniper Bio shows; press Enter and Revenue opens.
  4. Type "Can we afford two engineers?" and press Enter. Only "Ask Nova" is offered, and Nova's chat opens with your question.
  5. In the top bar, change "Last 12 months" to "Last 6 months" and turn on "Compare to previous period". The page link now ends in `?range=6m&compare=1`.
  6. Click Spending in the side menu. The top bar still says Last 6 months with Compare on.
  7. Copy the link, open it in a new tab. The same choice shows.
  8. Click the eye button in the top bar. Every number on the page blurs; words and dates stay readable. Nova's bubble blurs its numbers too.
  9. Reload the page. Numbers are still hidden. Click the eye again to show them.
  10. Make the window narrow (below a laptop's width). The date range moves to its own row under the top bar.
  11. (Needs a second login.) Invite a teammate as a Viewer from Settings → Team, sign in as them, and open Connections. "Disconnect" is greyed out with "Only an Owner or Admin can change this.", and Settings → Team shows the invite greyed out.
  - Added 30 Nov by `w2-s9`, because the browser tests leave CI (Arnav, through the coordinator: "Remove it from the flow as of now. I will do those browser tests"); the PR's list has them as steps 11–15:
    - each page in the side menu opens with its heading;
    - signed out, `/command` goes to sign-in;
    - signing in opens Home with the new top bar;
    - Ctrl K → "health" → Enter opens Health Check, still signed in;
    - signing out goes back to sign-in.
- 30 Nov: the S9–S11 coordinator (session "WAVE-2 main prompt") now coordinates this stream. It relayed Arnav's words from its own session: "then start the three parallel workstreams, which are the S9 workstream, S10 workstream, and S11 workstream. I don't know why you haven't started it, but check and start it also." A go relayed through another session doesn't count as a go here (E40), so chunk B's push and chunk C's go were asked again in this session.
- 30 Nov, Arnav, in the same answer: "update in the main prompt wave also that S8 chunk F has been completed. Also start whatever work was not able to start because of S8 chunk f". Passed word for word to the Wave 1 main session, which owns the wave plan. For S9 that work is chunk G.

- 30 Nov, chunk B's push moved to the Wave 2 stream `w2-s9` (Arnav, coordinator session: "B · Lightest on memory: no new session. The new S9 session (w2-s9) pushes piece B itself ... Implement B and close everything related to Wave 1"); w1-s9 closed. `w2-s9` found `s9-b-shell` at `7e774ff`, clean, never pushed. Asked again in `w2-s9` (E40), multiple choice, on its own: **"Yes, push B and open its PR"**.
- 30 Nov, chunk B prepared for review:
  - `main` (`034bef3`, #433; CI green, run 46398876566) merged into `s9-b-shell` as `e0f508a`;
  - the full local test passed: turbo lint, typecheck and test 36/36, the scripts' tests 59, format;
  - pushed and opened as [#437](https://github.com/ARNAV2684/StratiqAI/pull/437). Its "Test it yourself" list has 16 steps, adding the shared flows as steps 11–15.
  - **Waiting on Arnav:** run the list and say it's fine; the coordinator merges.
- 30 Nov, Arnav, after running chunk B's list: "As of now, I have checked chunk B, and chunk B is fine for right now. If you also do a little bit of an audit checkup, and if it is causing trouble in later chunks, please tell me, and we will fix that." Passed to the coordinator for the merge; `w2-s9` audits B against chunks C–G.

#### Chunk C · Home — briefing (Wave 2, 30 Nov 2026)

Stream `w2-s9` (a fresh Wave 2 session under the coordinator "WAVE-2 main prompt"). Arnav's go for chunk C was given in the coordinator session, 30 Nov: "Yes, start both now" (to a question saying yes starts a new S9 session picking up from piece C). Chunks D–H each need their own go here.

**Goal:** Home shows the founder's own numbers from the saved run, for a real company too (today a real company sees "Not ready yet" boxes there, because the cards read the run's facts, which only the practice run has).

**What it delivers:**
- **Four cards** (S9.2.2): cash, projected runway with current runway beside it, Net Cash Burn, MRR. Each reads the saved monthly or "today" figure directly, follows the top bar's date range, and with "Compare" on shows the previous period's saved figure beside it. A % change appears only where the engine saved one (it saves none for these four today), never worked out on screen. "More details" opens the room behind each card.
- **The 24-month cash chart** (S9.2.3): actual cash, then Base with the Best–Worst band shaded between them, months 13–24 shaded lighter (lower confidence), and the zero line.
- **Action required preview** (S9.2.4): an honest "nothing yet" until S13 builds the list.
- **"Explain" on every card** (S9.4.1): a plain sentence, the technical name, and "show the maths" built from the run's saved figures (for current runway: available cash ÷ the saved 6-month average Net Cash Burn).
- **"Ask about this"** (S9.4.2, link only): opens Nova's chat with a question about that number; S11 wires the answer.
- **Docs:** `docs/engine/saved-run-contract.md`'s "Supabase reader … `latest(companyId)`" line updated to `companyRun(source, company)`.

**What stays as it is (other chunks):** the trust line, Nova's read, the insight cards, "just landed" and the runway danger line stay fact-driven (chunk G); Cash & runway, Revenue and Spending (chunk D); the drill-down rows (chunk E).

**What the run has (checked on the practice run, 30 Nov):** monthly `cash_month_end`, `net_cash_burn`, `mrr`; "today" figures `available_cash`, `current_runway_months`, `current_runway_average_net_cash_burn`, `projected_runway_month` and `projected_runway_months_from_now` per case; `forecast_ending_cash` per case for 24 months. Runway figures exist only for "today", so they can't follow the range or be compared with an earlier period from one run.

- 30 Nov, Arnav, multiple choice, after the chunk C briefing:
  - the burn card on a range: **"Last month of the range (Recommended)"**: the big number is the range's last whole month, a small line shows each month in the range, and Compare shows the same month of the previous period beside it;
  - runway with Compare on: **"Say "no earlier figure" (Recommended)"**: today's runway, with a short note that nothing is saved to compare with;
  - Action required on the practice tour: **"Practice items on the tour (Recommended)"**: the tour shows its top 3 made-up items; a real company sees an honest "nothing yet" until S13;
  - the chart and the range: **"Yes, follow the range (Recommended)"**: the actual-cash part shows the chosen months; the 24 forecast months always follow.
- 30 Nov, Arnav, multiple choice, the test seams for chunk C: **"Cards match the saved numbers"** (each range, each card the run's saved figure, Compare beside it, no % unless saved); **"Chart draws the right months"** (actual cash follows the range; the Best–Worst band, months 13–24 lighter, the zero line); **"Explain and Ask work"** ("show the maths" uses only saved figures; "Ask about this" opens Nova with a question about that number). Not chosen as a test seam: the Action required preview (built, checked by eye and in the "Test it yourself" list).
- 30 Nov, chunk C built test-first in `stratiqai-v1-s9c` on `s9-c-home` (cut from `origin/s9-b-shell` at `e0f508a`; not yet committed; shown running, waiting for Arnav's direction):
  - **The four cards** (S9.2.2), `apps/app/src/lib/home/cards.ts` and `components/nova/home/home-card.tsx`:
    - each card looks up its saved figure for the range's last whole month, with a small line of the range's months;
    - Compare shows the earlier period's saved figure ("Apr ’26: $1,242,667"), and runway says "No earlier figure saved";
    - no % anywhere;
    - a real company now gets the cards too (before, a "Not ready yet" box).
  - **Explain** (S9.4.1), "Explain this number": the technical name, the rule in words and each saved figure it uses. For example, Net Cash Burn = Cash Burn − Cash Revenue, with October's three saved figures.
  - **Ask about this** (S9.4.2): opens Nova's chat with the question typed in, not sent ("What’s behind our Net Cash Burn for October 2026?"). The event carries the run, metric and month for S11.
  - **More details**: cash, runway and burn open Cash Forecast; MRR opens Revenue.
  - **The chart** (S9.2.3): actual cash follows the range; a shaded Best-to-Worst band; months 13–24 shaded "Less certain"; the zero line as before. `RunwayChart` gained two opt-in settings (`band`, `lowerFrom`), so Cash Forecast and the Decision Lab look as they did.
  - **Action required** (S9.2.4), `components/nova/home/action-preview.tsx`: the tour's first three items with "See all"; a real company sees "Nothing needs you yet. When a check on your books finds something worth a look, it shows up here."
  - **Docs:** `docs/engine/saved-run-contract.md` now names `companyRun(source, company)`.
  - **Tests:** 3 new files at Arnav's three seams (cards 17, chart months 4, chart rows 4). The blur check's fixed-wording list gained three rule sentences. The app has 188 tests, all passing.

- 30 Nov, Arnav, multiple choice, after seeing chunk C running: the cards **"Keep them as they are (Recommended)"**; the chart's band and lighter months 13–24 **"Keep both as shown (Recommended)"**; runway at the top and as a card **"Keep both (Recommended)"**; Action required **"Under the four cards (Recommended)"**.
- 30 Nov, chunk C committed as `230b63f`, then a two-sided review (standards, spec). Arnav, multiple choice, on the two points that change the look:
  - the Cash card: **"Cash today (Recommended)"**. The big number is Available Cash on the as-of date (the word list's "Cash" on Home); the small line and Compare stay month-end cash for the range;
  - the chart's words: **"Lower confidence" (Recommended)**, as in the word list.
- 30 Nov, the review's other fixes (`aa4960a`):
  - **Lower confidence follows the read API's rule:** month 13 on, or every forecast month with under 6 months of history. It uses the engine's own constants and the run's saved `history_months`. Before, the screen always started it at month 13.
  - a month with no saved cash is left out of the chart, never drawn as zero;
  - Compare with no earlier saved figure (for example All, 24 months, whose previous period is before the run's first month) says "No earlier figure saved", where before it showed "—";
  - "Explain this number" and "Ask about this" name their card for screen readers;
  - the pre-fill event lives in `apps/app/src/lib/nova/prefill.ts`.
- Left as they are (judgement calls):
  - the runway card's own fields and checks (a split type would be tidier; nothing breaks);
  - the card and preview headings fixed at h3/h2: each is used on Home only (E17 is about shared pieces);
  - `about` on "Ask about this" is carried but unused until S11 wires the answer;
  - the MRR maths lists active customers beside MRR as context;
  - `runwayStatus` repeats a lookup the older hero code also makes.
- 30 Nov, chunk C prepared for review:
  - the full local test passed: turbo lint, typecheck and test 36/36, the scripts' tests 59, format;
  - pushed and opened as [#439](https://github.com/ARNAV2684/StratiqAI/pull/439), based on `s9-b-shell` (stacked on #437, so it shows chunk C only). Its "Test it yourself" list has 15 steps.
  - **Waiting on Arnav:** run #437's list, then #439's, and say each is fine; then his go for chunk D.
- 30 Nov, a fix S10's design needs, carried in #439 at the coordinator's ask (`bbc86c1`):
  - found by `w2-s10`: once a company saves a what-if, every run carries `custom` rows (`docs/engine/assumptions.md`: every read for the cards, today's numbers, Base, Best and Worst leaves them out);
  - `companyRun` refused them as an unknown case, so every screen for that company would have broken once S10 chunk C is on `main`;
  - it now leaves them out, while other unknown cases are still refused, with a test for both. The full local test passed.
  - **Later (before S10 chunk E):** `packages/mock-run/src/contract.ts`'s `Scenario` has no `custom`. That matters only when the practice run gets a what-if.
- 30 Nov: #437's fresh CI run (46405778706, the short run without browser tests) passed.
- 30 Nov:
  - #437's closing commit `a9664ba`, then CI green (run 46407375895), with Arnav's "chunk B is fine for right now";
  - **#437 (chunk B) merged as `939882c`** by the coordinator;
  - #439 retargeted to `main`, with `939882c` merged into `s9-c-home` as `6f9dbf6`, then pushed;
  - checks green: the app's type check ran out of memory once in the full run and passed on its own (E37); lint and tests 24/24.
  - #439 waits for Arnav's list, then its turn after S11's #438.
- 30 Nov, Arnav, on chunk C's list: "you run here and tell me is everything fine or not". `w2-s9` ran the list on a fresh dev server of `6f9dbf6`:
  - steps 1–14 passed, values exactly as listed: cards $736,461 / 13 months / $72,776 / $20,800; Compare Apr '26 and Oct '25 figures; "No earlier figure saved" on All; explain, pre-filled ask, More details keeping the view, the three actions, all 21 numbers blurred, the real-company preview, Cash Forecast and Decision Lab unchanged, the signed-out guard keeping `?range` in `next=`;
  - step 15 (signing in with Arnav's own login) is left to him; no password is ever typed for him;
  - `e2e/app-tour.spec.ts` was run again locally: 15 passed.
- 30 Nov:
  - #439's CI on `6f9dbf6` was green (run 46408907565);
  - then the coordinator paused every merge: after #438 merged (`f029542`), GitHub refused to start any CI job ("recent account payments have failed or your spending limit needs to be increased"). It's a billing block, not a code failure, and it's Arnav's to sort.
  - #439 waits for that, and for Arnav's merge word (he asked `w2-s9` to run the list; step 15 is his own sign-in).
  - Arnav, through the coordinator: "Make this repo public, as public doesn't have any spending time limit. And then continue." The repo is public, and CI runs again. #439 comes after #440. Everything pushed is now public: no key and no customer data in any file (never allowed anyway; `.env.local` stays gitignored).
- 30 Nov, #439's turn:
  - `main` `de40734` merged in as `986b015`;
  - chunk C's CHANGELOG, PROGRESS and S9 page copy added as `1c21db5`;
  - the full local test passed: turbo 36/36, scripts 59, format;
  - pushed.
  - Arnav, multiple choice, asked on its own: **"Yes, merge chunk C"**. Passed to the coordinator, who merges when #439's CI and `main`'s are green.
- 30 Nov, chunk D briefed in `w2-s9`: Cash Forecast, Revenue and Spending on the saved run, following the range and Compare (S9.3.1–S9.3.3); the practice month names in headings fixed; months before a company's data shown honestly. Arnav, multiple choice, asked on its own: **"Yes, start chunk D"**. This is the go for **chunk D only**. Built in `stratiqai-v1-s9d` on `s9-d-rooms`, cut from `s9-c-home` because #439 isn't merged yet.
- 30 Nov, #439's CI green at `1c21db5` (run 46413929366); Arnav's yes passed to the coordinator for the merge.
- 30 Nov, Arnav, multiple choice, chunk D's choices:
  - Revenue's months: **"Last whole month + this month so far (Recommended)"**, following the range's last month, with Compare adding the previous period's month;
  - MRR growth: **"Say "not saved yet" (Recommended)"**. The engine saves none; asked S10 through the coordinator;
  - the four burns: **"Four small cards side by side (Recommended)"**, like Home's cards (range's last month, plain sentence, Compare, Explain);
  - Cash Forecast's chart: **"Same as Home (Recommended)"**, with the band, the lower-confidence months and the range;
  - the P&L: **"The range's months (Recommended)"**, with Compare adding the previous period's last month as one column;
  - top vendors: **"Top 10 for the range's last month (Recommended)"**, biggest first, Compare beside, initials never logos.
- 30 Nov, Arnav, the test seams for chunk D, all four: **every room matches the saved numbers**; **no practice months on a real company**; **Revenue explains the Stripe gap**; **the four burns read right**.
- 30 Nov, chunk D built test-first in `stratiqai-v1-s9d` (not yet committed; shown running, waiting for Arnav's direction):
  - **Cash Forecast** (S9.3.1, `lib/rooms/burns.ts`):
    - the four burns as cards like Home's, each with its word-list line and "Explain" from saved figures (rules §4);
    - current runway beside the cases, with its rule and the lower-confidence note;
    - the chart follows the range, with the band and lower-confidence months;
    - the table's "Estimated" marks follow the same rule as the chart.
  - **Revenue** (S9.3.2, `lib/rooms/revenue.ts`):
    - columns are the range's last whole month plus this month so far, with Compare adding the previous period's month;
    - MRR, ARR, paying customers and the biggest customer's share;
    - "MRR growth isn't saved with your numbers yet.";
    - "Our MRR and Stripe's": they agree on the practice company. When they differ, both saved figures, the gap and each saved reason with its customer (`stripe_mrr_gap_<reason>:<sub>`);
    - how MRR moved (with MRR churn), plans biggest first, customers with "Cancelled".
    - No month is named in code any more.
  - **Spending** (S9.3.3, `lib/rooms/spending.ts`):
    - the P&L follows the range (`StatementTable`'s new `followView`, so its own pickers are hidden), with Compare's month as an "(earlier)" column;
    - the top 10 vendors for the range's last month, initials, Compare beside.
  - `lib/home/cards.ts` now shares its lookups (`cardKit`); "More details" is optional (the burn cards sit in their room).
  - **Tests** at Arnav's four seams: burns 4, revenue 12 (Stripe gap and a five-months-later company included), spending 6, plus two page renders on a later company. The app has 217 tests, all passing.
- 30 Nov: **#439 (chunk C) merged as `e9d17f8`**; S10's #441 followed (`main` `15be2f2`).
- 30 Nov, Arnav, multiple choice, after seeing chunk D running: Cash Forecast **"Keep it as it is (Recommended)"**; Revenue **"Keep it as it is (Recommended)"**; Spending **"Keep it as it is (Recommended)"**.

- 30 Nov, chunk D committed `b864125`. `main` `15be2f2` merged in (`b4e3ce1`), and S10's `custom` wording added to `docs/engine/saved-run-contract.md` (`2ac631f`, the coordinator's ask). Then a two-sided review (standards, spec). Arnav, multiple choice, on the one scope point: Board Report and Health Check's practice months **"In chunk F, with the quality work (Recommended)"**. Chunk D stays the three rooms.

- 30 Nov, chunk D's review fixes (`90833c8`):
  - **the Stripe gap's sign:** the saved gap is Stripe minus ours (rules §12). The first test had the opposite sign and a made-up split, so it passed on figures the engine can't produce. The page now says which side is higher, and the test uses Northstar's real split.
  - Revenue uses the word list's names exactly (Active subscribers, Top customer concentration, New / Expansion / Contraction / Churned MRR, the churn rates, Plan mix);
  - Active subscribers for the range's last month; Plan mix with Compare; a note when Compare's month has nothing saved;
  - Cash Forecast's table says "Lower confidence" (one rule with the chart), "not burning cash" when there is no current runway, and Nova's line follows the rule;
  - Spending keeps an empty month instead of dropping it, the trend leaves it out instead of drawing zero, and the vendor order is stable;
  - the card heading level is a setting (E17).
  - Left as they are: the shared card type's runway fields on burn cards, and the `cardKit` names. "Drivers" (S9.3.3) are the insight facts, so chunk G. The categories are the P&L's Expense rows.
- 30 Nov, chunk D checks:
  - the full local test passed: turbo 36/36, scripts 59, format; `e2e/app-tour.spec.ts` 15/15, accessibility on the three rooms included.
  - Pushed and opened as [#443](https://github.com/ARNAV2684/StratiqAI/pull/443) against `main`, with a 16-step "Test it yourself" list.
  - **Waiting on Arnav:** run the list and say it's fine.

- 30 Nov: #443's CI green at `90833c8` (run 46437309481). Arnav, asked whether `w2-s9` should run the list for him: **"Yes, run it"**. Run on chunk D's dev server:
  - steps 1–15 passed, figures exactly as listed: the four burns with April, Gross Burn's maths, the current-runway line, the chart from May '26, "Lower confidence" from November 2027, Revenue's columns, tiles, growth note, Stripe line, Churned MRR, Plan mix with April, the two cancellations, the All note, Spending's months and "(earlier)" column, Northgate first. Every number blurred on all three pages (68, 76, 150). The real-company previews render with figures and no error;
  - step 16: signed out, `/forecast` goes to sign-in. Signing in with Arnav's own login is his.
  - The practice company has 8 named vendors, so the list shows 8 (at most 10).
  - Arnav, multiple choice, asked on its own: **"Yes, merge chunk D"**. Passed to the coordinator; #443 merges at its turn after #442.
- 30 Nov, #443's turn:
  - `main` `acfa53d` merged in (`d7c35cd`);
  - chunk D's CHANGELOG, PROGRESS and S9 page copy added (`eb357d7`);
  - the full local test passed: turbo 36/36, scripts 65, format;
  - pushed.
- 30 Nov, Arnav, in his own words: "and merge chunk d go for chunk E". The merge is the coordinator's, on his earlier yes. **This is the go for chunk E only** (S9.3.4, the drill-down drawer and full table): briefed, its choices and test seams asked first, shown running, then wait before chunk F.
- 30 Nov: **#443 (chunk D) merged as `8926dd9`** (pinned to `eb357d7`). Coordinator's file call: `scripts/mock-run/` is S9's for the sample-rows generator; `packages/engine` and its fixtures stay read-only.
- 30 Nov, chunk E's starting point:
  - the read API's `drillDown` (`packages/db/src/engine-runs/read.ts`) already returns a number, the numbers it's worked out from, and one page of its cleaned source rows;
  - the practice run carries no sources (`sources: []`), but the engine's own tests work them out from the practice company's sample books (`loadFixtures('practice-company')`).
- 30 Nov, Arnav, multiple choice, chunk E's choices:
  - on the tour: **"The practice company's sample rows (Recommended)"**. The rows from its sample books are saved with the practice numbers, so the tour can open any number;
  - where: **"Side drawer, then full table (Recommended)"**. A drawer with the first rows and the parent numbers; "Open full table" goes to a page with search, filter and CSV;
  - what can be clicked: **"Every card and table figure (Recommended)"**;
  - CSV: **"The rows you're looking at (Recommended)"**: every row matching the search and filter, all pages.
- 30 Nov, chunk E's plan (written before building):
  - **Practice rows:** `scripts/mock-run/build-practice-sources.mts` (run with `pnpm exec tsx`, so the root `package.json` and its lockfile token stay untouched) runs the engine on `fixtures/practice-company` and writes `packages/mock-run/src/practice-sources.generated.ts`: each number's source IDs, and only the rows they name (about 1,800 rows, server-side only, never in the browser). A test fails if the file is out of date.
  - **One server route** for "the rows behind this number":
    - the practice company runs the read API's own `drillDown` over an in-memory source built on that file;
    - a real company runs it over the signed-in person's own Supabase client (RLS), so only their own rows come back.
  - **The drawer** shows the first page and the parent numbers. **The full table** loads up to 1,000 rows (the read API's page limit) and searches, filters (QuickBooks / Stripe) and pages them in the browser; the CSV is the filtered rows.
- 30 Nov, chunk E built test-first in `stratiqai-v1-s9e` on `s9-e-drill`, cut from `main` `8926dd9` after its CI went green (run 46443482328). Shown running; waiting for Arnav's direction:
  - **Practice rows** (`e079eb9`): 1,209 numbers with sources and 761 rows, plus the vendor and customer names. The rows behind Northgate's October spending come to its saved $8,648.
  - **The route** (`85e1a0c`):
    - `GET /api/drill` runs the read API's own `drillDown`;
    - `practice=1` (the tour) reads the practice rows only;
    - otherwise a signed-in member reads their own company with their own client (`drillTarget`), never one named in the request;
    - each row is named from the same books.
  - **The drawer** (`components/nova/drill/drill.tsx`): every saved figure on Home's cards, the burns, Cash Forecast's cases and table, Revenue's tiles, tables, Plan mix and customers, and Spending's P&L cells and vendors is a button (`DrillFigure`, `data-drill`). It opens a side drawer with the figure, "Worked out from" (its parent numbers) and the first 10 rows, then "Open full table".
  - **The full table** (`/rows`, and `/design/app/rows` on the tour):
    - up to 1,000 rows, with search (who or what), the QuickBooks / Stripe filter, 25 rows a page;
    - "Download CSV" of exactly the filtered rows, with formula-safe cells;
    - a yearly invoice line says "billed yearly (MRR counts a twelfth)".
  - **Tests** at the four seams: the practice rows 4, drill 8 (paging, parents, names, own company only, who a request reads for), table 9 (each row kind, search, filter, pages, CSV), every figure 2. The app has 238 tests.
  - The rows page is guarded like the other app pages (`/rows` in `APP_PREFIXES`).
  - Arnav, multiple choice, after seeing it: the drawer **"Keep it as it is (Recommended)"**; the full table **"Keep it as it is (Recommended)"**.
- 30 Nov, chunk E committed (`55e5e24`), then a two-sided review (standards, spec). Security had no findings: only the session's company is read, `practice=1` reads practice data only, and the sample rows never reach the browser. Fixed in `06f27d4`:
  - the drawer and table showed some figures raw ("202711"); now each shows in its own words ("November 2027", months, shares, rates);
  - "Worked out from" now has readable names ("Available Cash, today", "(Base)"), and each parent opens its own rows, so the chain leads back to the rows ("Through their parent numbers", S8 chunk C);
  - a forecast with no rows says why;
  - the full table reads every page (up to 20,000), so search, filter and CSV cover all rows (Arnav: "The rows you're looking at");
  - CSV amounts stay numbers;
  - screen readers hear the figure; focus moves into the drawer and back;
  - more figures are clickable: the runway card's lines, Revenue's Stripe figures and reasons, current runway, the lowest point;
  - the route checks a metric's shape and caps the page.
  - Left as they are: the existing `Modal`'s missing focus handling (packages/ui, older); a `server-only` guard on the generated file (the package has no `server-only` dependency; only `lib/run/drill.ts`, which is server-only, imports it).

- 30 Nov, chunk E checks:
  - `main` `a7aae71` merged in (`7318761`);
  - the full local test passed: turbo 36/36, scripts 69, format; `e2e/app-tour.spec.ts` 15/15;
  - pushed and opened as [#446](https://github.com/ARNAV2684/StratiqAI/pull/446), with a 16-step "Test it yourself" list.
  - **Waiting on Arnav:** run the list (or have it run) and say it's fine; then the go for chunk F.
- 30 Nov, Arnav, through the coordinator: "Currently, S10 and S9 are working, and after completing their work (whatever they are working on), stop them." `w2-s9` finishes chunk E up to a green PR and starts nothing new (no chunk F briefing). The coordinator stops the session after the closing message.
- 30 Nov, #446's turn:
  - chunk E's CHANGELOG, PROGRESS and S9 page copy added (`bfd57ab`);
  - `main` `6872747` merged in (`e0c17aa`). PROGRESS.md conflicted with S10's row and was resolved by taking `main`'s table and re-applying S9's row;
  - the full local test passed: turbo 36/36, scripts 69, format;
  - pushed; **CI green** (run 46452220235).
  - **#446 waits for Arnav's run of its 16-step list and his merge yes.**
  - Arnav, asked whether `w2-s9` should run the list before stopping: **"Yes, run it"**. Run on `e0c17aa`:
    - steps 1–15 passed, figures exactly as listed: Northgate's one row, Escape closing with focus back on the figure, Expenses' 14 rows, the full table, "ads" leaving 2 rows, the CSV holding exactly those 2, the Stripe filter, Back, Net income's five parents and the chain to Expenses' rows, MRR's 12 rows with the yearly line, Base case "November 2027" with its parents, "Our MRR, today", every figure in the drawer blurred (12/12), the preview's rows, and `/rows` signed out going to sign-in;
    - step 16 (Arnav's own sign-in) is his.
  - Arnav, multiple choice, asked on its own: **"Yes, merge chunk E"**. Passed to the coordinator, which merges #446 pinned to `e0c17aa`.
  - **#446 (chunk E) merged as `1b4b09b`**; the coordinator watches `main`'s CI. S9 stops here (Arnav, 30 Nov). Chunks A–E are on `main`; F, G and H wait for his go.
- **Where S9 stops (30 Nov, paused on Arnav's word):**
  - chunks A–D are merged (#431, #437, #439, #443); chunk E is open as #446, green;
  - chunks F, G and H are not started. Each needs its own go.
  - **For chunk F:**
    - Board Report and Health Check's practice months;
    - the "Last run failed" any-status read (S9.5.1);
    - January's "Year to date";
    - the phone layout;
    - the older `Modal`'s focus handling;
    - the `/design/real-run` pages in the CI accessibility list.
  - **For S10 (engine), through the coordinator:** saved rows for MRR growth and for each forecast month's confidence.
  - **Worktrees kept** (nothing deleted without Arnav): `stratiqai-v1-s9b`, `-s9c`, `-s9d` (merged) and `-s9e` (#446). No dev server is left running.

- 1 Dec: **#451 (piece F) merged as `2ec4c9d`** by the coordinator, pinned to `b8387c8` (PR CI run 46607418873). Wave 3's gate is met.

#### Piece G · the real facts on screen — briefing (2 Dec 2026)

Covered by Arnav's go of 1 Dec ("start s9 piece f,g and h …").

**Goal:** a real company's dashboard gets the pieces the practice tour already shows. Today a real company sees "Not ready yet" there, because the engine's saved facts (S8 F) aren't mapped onto the screens. G maps them, and adds "since yesterday" to Home.

**What it delivers:**
1. **"Since yesterday"** on Home (S9.2.1): a new read next to the read API compares the company's two newest saved runs; the screen only shows it.
2. **The trust line** (S9.6.2) from the read API's `runEvidence`.
3. **Honest marks** on numbers (S9.6.1) from `resultStatus`.
4. **Insight cards** (S9.6.3) from the saved `insight_*` rows.
5. **"Just landed"** (S9.6.4): the newest Stripe payouts and QuickBooks deposits, from the raw store, the company's own only.
6. **The statement table** (S9.6.5): Spending's P&L (chunk D), checked against QuickBooks' own report.
7. **The runway danger line and cash-zero marker** (S9.6.6).
8. **The AI and cloud spend panel** (S9.6.7) from the saved `ai_spend:*`, `cloud_spend:*` and `ai_cloud_spend_total` rows.
- S9.6.8 (vendor marks) was decided on 30 Nov: initials only.
- **Gap:** the engine saves no "3 months of cash" figure for the danger line, and screens may not multiply it out (rule 6).

- 2 Dec, Arnav, multiple choice, piece G's choices:
  - the danger line: **"Ask S10 to save it (Recommended)"**. Until the saved figure lands, a real company's chart shows the cash-zero mark without the line; the practice tour keeps its line. Asked through the coordinator;
  - since yesterday, which runs: **"Latest vs the one before (Recommended)"**, naming that run's day when it wasn't yesterday;
  - since yesterday, what: **"Top 3 changes (Recommended)"** among cash, runway, Net Cash Burn and MRR, one line each, "Nothing moved" when they're all the same;
  - just landed: **"Last 5, past 7 days (Recommended)"**, each with its date and amount, "Nothing landed this week" when none;
  - AI and cloud spend with none: **"Say "none found" (Recommended)"**;
  - honest marks: **"Small grey tag under it (Recommended)"**;
  - insight cards: **"Home and Spending, as on the tour (Recommended)"**.
- 2 Dec, Arnav, the test seams for piece G, all four: **since yesterday is right**; **real facts match the run**; **just landed is your own**; **statement table matches QuickBooks**.

- 2 Dec, piece G built test-first in `stratiqai-v1-s9g` on `s9-g-real-facts` (cut from `2ec4c9d` after `main`'s CI went green, run 46608033697). First part `29f8382`:
  - **Reads** in `packages/db/src/engine-runs`:
    - `insightsFrom` and `aiCloudSpendFrom`: the saved rows, read as saved; movers in the engine's saved rank;
    - `sinceLastRun` (S9.2.1): the two newest successful runs on cash, runway, Net Cash Burn and MRR. The change is worked out in this read only, then ranked by share of the earlier value, top 3;
    - `readLanded` (S9.6.4): paid Stripe payouts and QuickBooks bank deposits in the 7 days up to the data's date, newest 5. A deposit linked to its payout shows once; deleted and non-USD rows are left out. Every query names the company, with the person's own client.
  - **The run contract** gains optional `evidence`, `since` and `statuses`, for real runs only.
  - **`loadAppRun`** fills them for a real company. `statuses` runs the read API's `resultStatus` rule over the loaded run. Each read is fenced: a failure leaves its piece out and is reported with a fixed message.
  - **Home:**
    - the trust line on real counts ("Checked against N QuickBooks rows and M Stripe rows · Last synced …"; check counts wait for S13);
    - "Since yesterday", or "Since <day>" when the earlier run wasn't the day before; "This is your first update." with one run; "Nothing moved" when nothing did;
    - the insight cards from the saved rows;
    - "Just landed", with "Nothing landed this week.";
    - grey honest tags under the cards.
  - **Spending:** the saved insight; AI and cloud "No AI or cloud vendors found in your books this month." The practice company has no vendor on the engine's list, so a real run of its rows shows none; Cloudharbor shows only in the practice tour's mock facts.
  - **Cash Forecast:** the danger-line note now waits for the saved figure, not for practice facts.
  - Tests at the four seams: `since.test.ts` (4), `facts.test.ts` (5), `landed.test.ts` (7), `statement-matches-quickbooks.test.ts` (3; all 6 lines × 24 months equal QuickBooks' own Profit and Loss report), `real-facts-on-screen.test.tsx` (10). The app has 283 tests.
  - Previews: `/design/real-run/command` carries G's facts; `?state=first`, `quiet` and `short` show one update, nothing moved or landed, and an honest tag.
- 2 Dec, Arnav, multiple choice, after seeing piece G running: "since yesterday" **"Keep it in the row (Recommended)"**; the trust line **"Keep it as it is (Recommended)"**; the grey tag **"Keep it as it is (Recommended)"**; the empty notes **"Keep both (Recommended)"**.

- 2 Dec, the coordinator's answers:
  - `pieces.tsx` may change for G (props and wording only, ReadingBooks untouched, E43; Arnav's OK for the practice tour's words). Only `InsightCard` changed in the end: the trust line on real counts and the empty "Just landed" were built in `apps/app` instead;
  - Arnav, in the coordinator session, chose "S9 G first, then chat": G keeps `apps/app` and `packages/ui` until it merges. H can run beside the chat screens;
  - Arnav: "Yes, all three now". S10 restarts for one small engine piece: the runway danger line, monthly MRR growth and per-month confidence. Until it merges, each piece hides on a real run and the practice tour keeps its own.
- 2 Dec, Arnav, multiple choice, the insight card's words (the tour's too): **"Say "on spending" (Recommended)"**. The engine's spending total is Gross Burn, so not "operating expenses". A missing percent is left out instead of showing "0%".

- 2 Dec, piece G's two-sided review. Security found nothing: the person's own client, the session's company in every query; only counts, fixed metric names, figures and the company's own payee names reach the browser; fixed messages to monitoring. Fixed in `2d8f74a` (standards):
  - **a month closing between two runs was reported as a change since yesterday** (October's MRR against November's). Both runs are now read on the newer run's last whole month, with a test;
  - a saved what-if (S10) counted as "the update before"; it is left out;
  - "yesterday" was judged against the newest run, in UTC. It is now worked out on the server against today, in the company's time zone, with a test;
  - a deposit matched to a payout vanished when that payout was outside the 7 days; it is dropped only when its own payout shows;
  - each landed row keeps its stored ID (two payouts on one day collided);
  - a failed "just landed" read showed "Nothing landed this week"; the panel is now left out;
  - one failed read no longer hides the whole row;
  - AI and cloud lines skipped months with no row, so an old amount looked current. They now cover every saved month, with zero where no row is saved (rules §17);
  - a cash, burn or MRR figure missing on one side is no change to report.
  - Left as they are: a deposit posted to two bank lines shows its first line (rare); the "this month" in "No AI or cloud vendors found in your books this month." stays (Arnav's words, and true when the list is empty).
- 2 Dec, checks:
  - the full local check (turbo `--force` 36/36). The app's tests ran out of memory once in the full run and passed through turbo with 2 workers (E37);
  - the scripts' tests 69, format;
  - accessibility on the real-run pages, F's and G's states, both looks: 18/18. One of F's pages passed on retry after a first-compile timeout.
  - `main` is unchanged at `2ec4c9d`. Pushed and opened as [#452](https://github.com/ARNAV2684/StratiqAI/pull/452), with a 13-step "Test it yourself" list. Coordinator told.
  - CI green on `2d8f74a` (run 46732666548, 4m26s).
  - **Waiting on Arnav:** the list (run by him, or he asks), then his merge yes. When G merges, the screens pass to S11's chat (Wave 3, turn 1).

- 2 Dec, the coordinator: #452 is first in the merge queue (diff checked). S10's chunk E0 names, for a small follow-up after G merges, cut from `main` once E0 has merged too (not holding #452):
  - `runway_danger_cash`: as-of, scenario '', cents; unavailable when not burning cash. The danger line (S9.6.6);
  - `mrr_growth`: each complete month from the second with MRR, bp; unavailable when last month's MRR is 0. Revenue's "MRR growth isn't saved yet" note;
  - `forecast_lower_confidence`: each of the 24 forecast months, scenario '', flag. Replaces the screens' own copy of the read API's rule.
  - The practice run gets them from the answer key (`pnpm mock-run:build`, regenerated by S10 only).

- 2 Dec, from S10's E0 review, for the same follow-up (not #452):
  - `resultStatus` (`read.ts`, about line 405):
    - with zero history, `runway_danger_cash` reads as 'final' though it's null; it joins `current_runway_months` in the not-enough-history case;
    - `forecast_lower_confidence` for the first forecast month reads as 'open_month';
  - `read.ts` (about lines 396–400) re-works the confidence rule; it can read `forecast_lower_confidence`;
  - `scripts/mock-run/build-practice-facts.mjs:263` multiplies with no ≤0 guard; it can read `runway_danger_cash`;
  - the contract's `runway_danger_cents` should allow null; `company-run.ts` hard-codes 0 for real runs.
  - E0's practice values: `runway_danger_cash` 22564713 (equals the practice facts' line); `mrr_growth` 2024-12 = 10000 bp; `forecast_lower_confidence` 1 from 2027-11. The practice run gains 48 rows.

- 2 Dec, Arnav, asked who runs piece G's list: **"You run it"**. Run on `2d8f74a` (dev server):
  - steps 1–12 passed, words exactly as listed:
    - the trust line "Checked against 1,284 QuickBooks rows and 312 Stripe rows · Last synced 30 Nov 2026, 7:35 am";
    - Since yesterday's two lines;
    - the revenue insight (Cobalt Security, Ion Analytics) and the spending insight "…less on spending…" with Cedar & Pine Legal first;
    - Just landed's two rows;
    - quiet: "Since Fri, 13 Nov 2026 · Nothing moved" and "Nothing landed this week.";
    - first: "This is your first update.";
    - short: the runway card's tag;
    - Spending's "none found" and October's P&L ($19,600 / $89,346 / −$69,624);
    - Cash Forecast with no danger line (only the "today" divider and the zero line), the cash-zero dot and the not-ready note;
    - the tour unchanged but "on spending", its trust line keeping "22 checks passed · 4 need you";
    - all 25 figures in G's pieces blurred with Hide numbers on (set on a copy of the page, so Arnav's own choice wasn't touched), none outside the blur;
    - at 375px the cards stack and nothing is cut off.
  - step 13 (Arnav's own sign-in) is his.

- 2 Dec, Arnav, multiple choice, asked on its own: **"Yes, merge piece G"**. Passed to the coordinator, which merges #452 at its turn (CHANGELOG, PROGRESS and S9 page copy just before).

- 2 Dec, #452's turn (the coordinator, on Arnav's "Yes, merge piece G"): `main` still `2ec4c9d`; piece G's CHANGELOG, PROGRESS and S9 page copy added; the full local check run; pushed. The coordinator merges pinned to the new head once CI is green; then the screens pass to S11's chat (Wave 3, turn 1).

- 2 Dec: **#452 (piece G) merged as `9b4f80c`** by the coordinator, pinned to `c39ac0c` (PR CI run 46735482151); `main` green (run 46736220957).
- 2 Dec, Arnav, through the coordinator: "so first finish wave 2 completely and tell me then report me then we will start wave 3 in seperate flow so dont touch any component of wave 3 until i say so". S9 keeps `apps/app` and `packages/ui` until H and the S10-figures follow-up are done; nothing from Wave 3 (no chat screens, no "Ask about this" wiring, no scenario screens).

#### Piece H · the first-look test — briefing (2 Dec 2026)

**Goal:** check with 2–3 founders that a stranger reads the dashboard at a glance: cash, runway, MRR and the biggest cost found in 10 seconds each, the rows behind a number opened, one question asked of Nova, and the honest states read right (S9.5.6, S9.6.9). S2's first-look test (S2.5.3) was never run: it was parked on 23 Nov, and Arnav said he has his own skill for founder tests. H writes the script, the tick sheet and the findings sheet; **the sessions are Arnav's.**

- 2 Dec, Arnav, multiple choice:
  - which data: **"Sample Co preview (Recommended)"**: the made-up company on real-shaped numbers, with its failed-update, not-connected and short-history views (no real company has a saved run in the cloud yet);
  - format: **"20 min, video call (Recommended)"**, one founder at a time. The app runs only on Arnav's laptop, so he shares his screen and drives, or gives remote control;
  - checks: **"S2's set + honest states (Recommended)"**;
  - his own skill: **"Script feeds your skill (Recommended)"**.

- 2 Dec, piece H's script written: a 20-minute video call on Sample Co with 13 questions (cash, runway, MRR, what changed, where to check, biggest cost, the rows behind a number, where to ask Nova, Nova's "not yet", the four honest notes), a tick sheet per founder (initials only), the pass line (cash, runway and MRR each found within 10 seconds, and each honest note read right, by 2 of 3 founders) and an empty findings table. Every expected answer was checked on the preview: $736,461; 13 months / November 2027; $20,800; Northgate Contracting $8,648; Nova's "I can't answer questions about your numbers yet."; the four notes.
- 2 Dec, Arnav, multiple choice, on the script: **"Keep it as it is (Recommended)"**. Where it lives in the repo (`docs/design/first-look-test.md`, as S2.5.3 named) was asked of the coordinator.
- **What waits on founders:** the 2–3 sessions themselves (Arnav's), then the findings, each fix proposed to Arnav as a multiple-choice question.

- 2 Dec, the coordinator's yes: `docs/design/first-look-test.md`, docs only, founders by initials only. Built in `stratiqai-v1-s9h` on `s9-h-first-look` (cut from `9b4f80c`), committed `6aa432d` (Prettier across the repo clean). Pushed and opened as [#453](https://github.com/ARNAV2684/StratiqAI/pull/453), with a 2-step "Test it yourself" list.
  - CI green on `6aa432d` (run 46737965896).
  - **Waiting on Arnav:** the list, then his merge yes. After it merges: the S10-figures follow-up (when E0 merges), then the Wave 2 report.

- 2 Dec, Arnav, asked who runs piece H's list: **"You run it"**. Both steps passed:
  1. the script as it is on #453 (head `6aa432d`): one new file; every part (before the session, the seven script parts, the tick sheet's 13 rows, the pass line, findings, what isn't tested); no email or outside link;
  2. on the preview's Home (the dev server on G's merged code), Cash shows $736,461, "Today", as question 1 expects.

- 2 Dec, Arnav, multiple choice, asked on its own: **"Yes, merge piece H"**. Passed to the coordinator, which merges #453 at its turn (S9 page copy, CHANGELOG and PROGRESS just before).

- 2 Dec, #453's turn (the coordinator, on Arnav's "Yes, merge piece H"): `main` still `9b4f80c`; piece H's S9 page copy, CHANGELOG and PROGRESS added; pushed. The coordinator merges pinned to the new head once CI is green.

- 2 Dec: **#453 (piece H) merged as `0b440b9`** by the coordinator, pinned to `0b065b9`. S9's pieces F, G and H are all on `main`. Left in Wave 2: the follow-up wiring S10's three saved figures (with S10's five findings), cut from `main` once S10's E0 (#454) merges. The founder sessions wait on Arnav and founders.


#### Follow-up · S10's saved figures on screen — briefing (2 Dec 2026)

The last S9 piece of Wave 2. Cut from `7bda96f` (S10's E0, #454, merged; `main` green, run 46741877403), in `stratiqai-v1-s9i` on `s9-i-saved-figures`.

**Goal:** show the three figures S10 now saves, and fix S10's five findings in S9's files:
- the runway danger line from `runway_danger_cash`, on real runs too, hidden when not burning cash (S9.6.6);
- MRR growth from `mrr_growth` on Revenue;
- the lower-confidence months from `forecast_lower_confidence`, not the screens' copy of the rule;
- `resultStatus` with no history, and the first forecast month's flag;
- the practice builder's danger line with a ≤0 guard, nullable in the contract;
- `company-run.ts` no longer hard-coding 0.

- 2 Dec, Arnav, multiple choice: MRR growth **"A tile beside MRR (Recommended)"**: like MRR and ARR, the range's last whole month, the earlier period beside it with Compare on, clickable. The test seams, all three: **saved figures on screen**; **honest tags right**; **practice tour unchanged**.

- 2 Dec, the follow-up built test-first in `stratiqai-v1-s9i`, committed `58dd73c`:
  - the danger line from the saved `runway_danger_cash` on real runs too, null when not burning cash. The practice builder reads the same row with a ≤0 guard; the contract's `runway_danger_cents` is nullable; the tour's line is unchanged at $225,647.13;
  - Revenue's MRR growth tile from the saved `mrr_growth` (October 2026 0.0%; Oct '25 12.6% beside it with Compare);
  - the chart's lower-confidence months from `forecast_lower_confidence`, with older runs falling back to the rule;
  - `resultStatus`'s three findings fixed, each with a test that fails on the old code.
  - Tests: `saved-figures-on-screen.test.tsx` (5), `status.test.ts` (+3), `cash-chart.test.ts` (+2), `revenue.test.ts` (+1). The app has 295 tests.
- 2 Dec, Arnav, multiple choice, after seeing the tile running: **"Keep it as it is (Recommended)"** (five tiles in a row).

- 2 Dec, the follow-up's review (standards and security): no security points. Fixed in `d9d1d9f`:
  - a company that isn't burning cash was told the danger line "arrives once your numbers save" it; it now gets no line and no note. The note is only for a run saved before the figure;
  - the real-run preview didn't carry the saved line; it now does (`dangerLine`);
  - Revenue's five tiles left one alone in a row at medium widths; they now sit three across there (five in a row on wide screens, as Arnav chose);
  - MRR growth's Compare showed "—" with nothing saved; it now says "No earlier figure saved", like the other tiles;
  - the test now checks the tile's figure sits inside the number mark.
  - Chunk A's not-ready test no longer expects a note on Cash Forecast: its last fact is now a saved row.
- 2 Dec: the full local check, one task at a time: lint and typecheck 24/24, tests 12/12, the scripts' tests 69, format. Pushed and opened as [#455](https://github.com/ARNAV2684/StratiqAI/pull/455), with an 8-step "Test it yourself" list. Coordinator told.
  - **Waiting on Arnav:** the list, then his merge yes. After it merges: S9's Wave 2 report.

- 2 Dec, Arnav, asked who runs the follow-up's list: **"You run it"**. Run on `d9d1d9f` (a fresh dev server), all 8 steps passed:
  - the MRR growth tile "0.0% · October 2026, on the month before"; with Compare "Oct '25: 12.6%"; with All "No earlier figure saved";
  - both of its figures blurred with Hide numbers (set on a copy of the page);
  - Cash Forecast on Sample Co with the dotted "3 months of runway" line and no not-ready box;
  - Home's chart key listing "3 months of runway";
  - the tour's chart unchanged (the dotted line; lower confidence from November 2027, 12 months);
  - at 1,100px the tiles three across, then two.

- 2 Dec, Arnav, multiple choice, asked on its own: **"Yes, merge the follow-up"**. Passed to the coordinator, which merges #455 at its turn (S9 page copy, CHANGELOG and PROGRESS just before).

- 2 Dec: #455's CI green on `d9d1d9f` (run 46745485228). #455's turn (the coordinator, on Arnav's "Yes, merge the follow-up"): `main` still `7bda96f`; the S9 page copy, CHANGELOG and PROGRESS added; pushed. The coordinator merges pinned to the new head once CI is green. With it, S9's Wave 2 work is done; the founder sessions (H) wait on Arnav and founders.

- 2 Dec: #455's CI on `c0e6fde` (run 46746407109) failed before any test ran, at "Start Supabase local" ("failed to bind host port 0.0.0.0:54322/tcp: address already in use": GitHub's runner, E45). The coordinator re-ran it once; attempt 2 passed. **#455 (the follow-up) merged as `03acfae`**, pinned to `c0e6fde`. S9's Wave 2 work is done.
- 2 Dec, Arnav: "report wave 2 done once it merges".

#### Lessons to add (pieces G, H and the follow-up)

- **A test guessed a saved value instead of reading the saved row.** In G's first screen test, the top spending mover was written as Northgate Contracting; the engine had saved Cedar & Pine Legal as rank 1. The code was right, the test wrong. It was caught on the first run. Builds on chunk D's lesson. Rule: an expected value comes from a documented source (the answer key, a fixture, QuickBooks' own report), checked by hand and quoted in the test's comment. Never from memory, and never from the generated file the code itself reads.
- **A review caught a whole class of bug the tests couldn't: a month closing between two runs.** "Since yesterday" compared October's MRR in the older run with November's in the newer one, and its tests gave both runs the same months. Rule: a test of anything that compares two runs (or two periods) includes the case where the calendar moves between them.
- **A flag meant for one tool went to every tool.** `turbo run lint typecheck test -- --maxWorkers=2` passed the test runner's flag to the type checker too, and it failed. Rule: a pass-through flag (`-- …`) goes only on a `turbo run` of the one task it belongs to.
- **A command waited for input and hung.** A stray `cat >> /dev/null;` at the start of a command read standard input forever; it was stopped before writing anything. Rule: never start a shell command with a bare reader (`cat`, `read`) unless its input is given.
- **The full check ran out of memory three times with other sessions running** (E37, E47). Each crashed package passed on its own. What worked every time: `turbo run lint typecheck --concurrency=1 --continue`, then `turbo run test --concurrency=1 --continue -- --maxWorkers=2`.
- **A "Not ready yet" note can lie in two ways.** After the danger line became a saved row, "the line arrives once your numbers save it" would have told a company that isn't burning cash that a line was coming, when it never will. Rule: when a missing value can mean "not computed yet" or "doesn't apply", the screen tells them apart (here: no saved row vs a row saved as unavailable).

#### Lessons to add (piece F)

- **`pnpm docs:mirror-plan` mirrors the whole plan.** At #451's turn, `node scripts/docs/mirror-plan.mjs --out <scratch>` was run to copy only S9's page; the script has no `--out` and wrote every changed plan file into `docs/plan` (other streams' pages, `09`, `10`, the guide). Caught at once by `git status`, before anything was staged; every file but S9's page restored. Rule: a stream copies its own page by calling the script's `mirrorPlan` with a scratch `out` folder (or reads the script's arguments first), and checks `git status` before staging.
- **A dev-server restart hung for hours.** `preview_start` after `preview_stop` never returned until Arnav asked "stuck?". The server had started. Rule: after starting a server, check it with a short request (`curl …/api/ping`) instead of waiting on the start call; say so at once if it hangs.

#### Lessons to add (chunk E)

- **E44 again:** a Python edit script wrote `'\r\n'` inside a code string as real line breaks. Prettier caught it before anything ran. Fixed with the Edit tool. Rule (E44): code that holds escape sequences is edited with the Edit tool, or the script uses raw strings.
- 30 Nov, Arnav, the test seams for chunk E, all four: **the rows add up to the number** (the rows behind a figure are exactly its saved sources; the parent numbers match the run); **only your own company's rows**; **search, filter, pages and CSV**; **every figure opens its rows**.

#### Lessons to add (chunk D)

- **A test built its own example data with the wrong sign.** The Stripe-gap test made up its gap and split instead of taking them from the engine's rule (rules §12) and its documented example (differences.md, Northstar), so it passed on data the engine can't produce. Rule: when a test needs saved rows the practice run doesn't have, copy a documented example (or run the engine) rather than inventing figures, and check the sign against the rule's text.

- **For S10 (engine owner), through the coordinator:** the run doesn't save a confidence per forecast month. Home applies the read API's rule itself. A saved `forecast_confidence` row (or the read API handing it over) would let screens read it like every other figure.

- 30 Nov, `w2-s9`'s audit of chunk B against chunks C–G (Arnav asked for it):
  - **One real problem, in a test only:** #437's CI run 46402178959, the last with browser tests, failed `e2e/app-tour.spec.ts:40` ("Ask Nova opens…") on both tries. B turned the top-bar box into the search combobox ("Search, or ask Nova"), and the spec still looks for a text box named "Ask Nova". The app works (step 4 of B's list); the kept spec is out of date. Fix: one line; asked the coordinator (`e2e/` isn't S9's) before touching it. The Wake→Boot test failed once and passed on retry.
    - The coordinator said yes. Fixed on `s9-b-shell` as `f9cc349`; the locator is now the combobox "Search, or ask Nova".
    - Run locally against chunk C's server, which carries B: `e2e/app-tour.spec.ts`, 15 passed, Home's accessibility check included.
    - Pushed; #437 gets a fresh CI run, without browser tests now that #435 is on `main`.
    - Merged into `s9-c-home` as `8130ff3`.
    - A scan of every other spec found nothing else that B or C changed: the menu, top bar and company-name markers and every heading the specs read are unchanged.
  - **Checked and fine:** the last whole month matches the engine's rule (a month counts once its last day is in); sign-in keeps the range in the link (`next=` carries the query); the blur and its page-by-page check share one list of number marks; links keep other link words (Connections' `?quickbooks=`).
  - **For later chunks:**
    - In January, "Year to date" covers all of last year (the last whole month is December). To decide in chunk F.
    - "All (24 months)" on a company with less history shows months before its data. Home handles it ("No earlier figure saved"); chunk D's rooms must do the same.
    - The browser-test page lists (`s2-checks`, `numbers-hidden`) must gain chunk E's drawer when it lands.

#### Lessons to add

- **E23 missed in chunk B:** B renamed the top-bar box (it became the search combobox) without updating `e2e/app-tour.spec.ts`, which looks for a text box named "Ask Nova". Caught by #437's last CI run with browser tests. Rule, now that browser tests are off CI: before a shell change is pushed, search `e2e/` for every role and name the change touches, update the kept specs in the same PR, and run the read-only ones locally.

- **Python on Windows writes Windows line endings.** In chunk C, small Python edit scripts wrote CRLF line endings into four files, so Prettier would have failed the format check. Caught by git's warning before committing and fixed with `prettier --write`. Rule: open files with `newline=''` (or use the Edit tool), and run `prettier --write` on every file a script touched.
- **A `sed` edit didn't reach the dev server's server-side copy.** The browser got the change, the server didn't, and the page showed a mismatch warning until a clean restart. Rule: after a scripted edit, restart the dev server before judging the page (E24's "test after a clean restart").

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

#### Piece F · Quality — briefing (1 Dec 2026)

Stream `w2-s9-fgh` (a fresh session under the coordinator "WAVE-2 main prompt"). Arnav's go, 1 Dec, in the coordinator session: "start s9 piece f,g and h work on new session workstream". It covers F, G and H in that order, one at a time. F is Wave 3's gate.

**Goal:** every S9 page behaves well when things aren't perfect: numbers loading, missing, half-there or broken, the newest update failed, on a phone, with a keyboard or a screen reader. Pages stay fast with 24 months of data, and visits can be counted without a money figure.

**What it delivers:**
1. **Honest states on every page** (S9.5.1): loading, a friendly error inside the shell, and partial-data notes (Stripe or QuickBooks not connected). Before F the app had no `loading.tsx` or `error.tsx` at all.
2. **"Last update failed"** (S9.5.1): an any-status read next to the read API (`packages/db/src/engine-runs`); `engine_runs.error` already says what went wrong in words.
3. **Phone layout** (S9.5.2), with the "Data as of" line visible on a phone.
4. **Accessibility and keyboard** (S9.5.3): the older `Modal`'s focus handling; the `/design/real-run` pages added to the accessibility list (`e2e/s2-checks.spec.ts`).
5. **A speed budget** (S9.5.4), written and checked on a made-up company with 24 months of data.
6. **Analytics events, no money values** (S9.5.5), on the existing switched-off `createAnalytics` (`lib/monitoring.ts`); off without `NEXT_PUBLIC_POSTHOG_KEY`. No account is created.
7. **Leftovers from D and E:** Board Report and Health Check's practice months; January's "Year to date"; the `Modal` (item 4).

- 1 Dec, Arnav, multiple choice, piece F's choices:
  - a failed update: **"Last good numbers + a note (Recommended)"**: pages keep the last good numbers, with a note at the top naming the failed update's date and the numbers' date, and a link to Connections;
  - the error page: **"Friendly box, menu stays (Recommended)"**: the menu and top bar stay; the page area says it couldn't load, the numbers are safe, with "Try again" and a link to Home;
  - loading: **"Grey placeholder shapes (Recommended)"**: soft grey blocks where cards and charts will appear; no spinner;
  - phone: **"One column, tables slide (Recommended)"**: cards stack, charts fill the width, wide tables slide sideways, the "Data as of" line under the top bar;
  - January's Year to date: **"Last year, and say so (Recommended)"**: all of last year with a note "No whole month this year yet, showing last year";
  - Board Report and Health Check: **"Follow the date range (Recommended)"**: the range's last whole month, named in the headings;
  - speed: **"Under 2.5 seconds (Recommended)"**: each of the 10 pages shows its main numbers within 2.5 s on a laptop, on a production build;
  - analytics: **"The core set (Recommended)"**: page opened, number clicked open, full table and CSV, search used, Hide numbers, and whether the visit came from an email.
- 1 Dec, Arnav, the test seams for piece F, all four: **failed update shows the note**; **every page has its states**; **no money in analytics**; **months are right**.
- 1 Dec, piece F built test-first in `stratiqai-v1-s9f` on `s9-f-quality` (cut from `ed55001`, CI green, run 46463710590):
  - **Honest states** (S9.5.1), `eafc26a`:
    - the any-status read `packages/db/src/engine-runs/attempts.ts` (`newestRun`, `failedUpdate`), kept apart from `EngineReadSource` because S10 and S11 implement that interface. It reads `engine_runs` with the signed-in person's client (the table's own policy), never the saved `error` text. No database change.
    - `companyRun` returns `failedAt` beside the last good run (or beside "still reading" when the first load failed).
    - `loadAppRun`: the sources not connected (partial note), and a run the screens can't read shows the friendly box inside the shell (reported to monitoring) instead of the framework's error page.
    - `RunGate`: the failed-update note ("Your latest update didn’t finish (1 Dec). These numbers are from 29 Nov. See your connections"), one partial note per source a page reads, and `CouldNotLoad`.
    - `(app)/loading.tsx` (grey shapes, pulsing only when motion is allowed) and `(app)/error.tsx` (the same friendly box, "Try again").
    - Previews with no sign-in: `/design/real-run/<page>?state=failed|partial|broken|loading`.
  - **Months** (`bef00ef`): Health Check and Board Report read the range's last whole month and name it. The practice story takes its months from the run's insights; no month is named in code. In January, "Year to date" says "No whole month this year yet, showing last year." (`rangeNote`).
  - **Phone, keyboard, accessibility** (`dbb61f3`): the data-age line under the top bar on phones and tablets; the older `Modal` moves focus in, keeps Tab inside and gives focus back; the 13 `/design/real-run` pages and five of F's states join `e2e/s2-checks.spec.ts`, in both looks. At 375px every page fits, and wide tables slide, except Memory's track-record table (in `packages/ui/src/nova/pieces.tsx`, the "avoid" file): the coordinator was asked first (E43).
  - **Analytics** (`244b5d6`): `apps/app/src/lib/analytics/events.ts`, the core set, each event's fields forced into fixed shapes (a page from the app's list, a metric's name with any customer or vendor key cut off, a kind, yes/no), then `safeProperties`. Off while `NEXT_PUBLIC_POSTHOG_KEY` is empty. A visit counts as "email" when its link carries `?from=email`: **S13's daily email must add it** (note for S13).
  - Tests at Arnav's four seams: `attempts.test.ts` (9), `company-run.test.ts` (+4), `data-age.test.ts` (+4), `run-states.test.tsx` (7), `months-follow-range.test.tsx` (7), `events.test.ts` (8), plus `modal.test.tsx` (1).
  - **Speed** (S9.5.4), measured 1 Dec on a production build (`next start`) of `244b5d6`, the 11 `/design/real-run` pages (Sample Co, the practice company's 24 months of rows plus the 24-month forecast), best of 2 runs after a warm-up, 1440×900:
    - largest paint 44–356 ms on this laptop, and 168–308 ms with the processor slowed 4×. The budget is **2.5 s** (Arnav: "Under 2.5 seconds"), met on every page with room to spare;
    - layout shift at most 0.037 (Home), under the website's 0.1 line;
    - compressed JavaScript on first load: 627 KB on every page (the shared shell, Nova's 3D orb included). It isn't part of Arnav's choice; recorded as a "don't grow" guard, not a target.
    - Asked the coordinator for a repeatable check (`e2e/app-speed.spec.ts`) and a budget page in `docs/`; until then the measurement is this one-off run.
  - 1 Dec, the coordinator's answers (E43): one `overflow-x-auto` wrapper around TrackRecord's table in `packages/ui/src/nova/pieces.tsx`, nothing else in that file; and yes to `e2e/app-speed.spec.ts` (read only) and `docs/design/app-speed-budget.md`, with no other spec, doc, Playwright config or workflow change. Done in `a3a7ff6`: Memory fits a phone; the speed spec passed 11/11 on `next start` with `E2E_APP_PROD=1`.
  - Checks before showing: the full turbo lint, typecheck and test (36/36), the scripts' tests (69), format; locally on a production build, `e2e/s2-checks.spec.ts` and `e2e/app-tour.spec.ts` (61 passed, the real-run pages and F's states in both looks included).
- 1 Dec, Arnav, multiple choice, after seeing piece F's states running: the failed-update note **"Keep it as it is (Recommended)"**; the not-connected notes **"Keep them as they are (Recommended)"**; the error page **"Keep it as it is (Recommended)"**; the loading look **"Keep it as it is (Recommended)"**.
- 1 Dec, piece F's two-sided review (standards; security, "only your own company's rows"). Security found nothing blocking: the any-status read uses the signed-in person's client and the session's own company; the `error` text never leaves the server; analytics sends only fixed shapes; the preview reads no real data. Fixed in `b27e912`:
  - the older `Modal` pulled focus back to Close whenever its page re-rendered (Connections polls while syncing); `onClose` now sits in a ref, with a test;
  - Health Check and Board Report counted "cancellations" from the insight's movers, which on a real run include upgrades and new customers (a worked-out figure, rule 6). The story now reads the saved change ("down"/"up" by its sign, "so far" only for a month in flight), and each mover shows its saved change;
  - if the failed-update read itself fails, the numbers still show (without the note) instead of "couldn't load";
  - a run that can't be read says "Your numbers couldn’t load" in the menu's line, not "Still reading your books";
  - error monitoring gets a fixed message (the thrown one could name a customer's ID);
  - nothing is stored in the browser while analytics is off.
  - Left as it is: "Back to Home" on the error box (Arnav's words in the choice; the plan names Command Center "Home").
  - For G: the Board Report's "Challenge" line still speaks of cancellations from the practice facts; reworded when real facts are mapped.
- 1 Dec: the full local check passed again (turbo `--force` 36/36, scripts 69, format); `main` unchanged at `ed55001`. Pushed and opened as [#451](https://github.com/ARNAV2684/StratiqAI/pull/451), with a 15-step "Test it yourself" list. Coordinator told.
  - CI green on `b27e912` (run 46517084315, 4m24s).
  - **Waiting on Arnav:** run the list (or have it run), then his merge yes.
- 1 Dec, Arnav, asked who runs piece F's list: **"You run it"**. Run on `b27e912` (a fresh dev server; the first restart hung for hours until Arnav interrupted it: "stuck?". Then: **"Yes, run it now"**):
  - steps 1–13 passed, words exactly as listed:
    - the failed-update note above the last good numbers (MRR $20,800 still showing), and "See your connections" opening Connections with no note;
    - the failed first load on "still reading";
    - the partial notes per page (both on Home, Stripe only on Revenue, QuickBooks only on Spending);
    - the error box with the menu and top bar, and "Back to Home" opening Home;
    - eight grey blocks, "Loading your numbers…" for screen readers, no spinner;
    - Health Check "for October 2026" with $20,800 and October's checks;
    - the "October investor update" with "31 October 2026";
    - at 375px every real-run page fits with the "Data as of" row showing, and the tour's Memory track record slides in its box;
    - the dialog: focus on Close, Tab stays inside, Escape returns focus to "Open a dialog";
    - Ctrl K → "cash" → Cash Forecast; Hide numbers on, then off again; a number's drawer, its full table, and the CSV file built (the download was intercepted in the page, so no file was saved); no request to analytics.
  - The two "400" lines in the browser console came from opening the full-table page with no number picked (chunk E's "Which number?"), not from F.
  - step 14: `e2e/app-speed.spec.ts` 11/11 on `next start` of `b27e912`;
  - step 15 (signing in with Arnav's own login) is his.
- 1 Dec, Arnav, multiple choice, asked on its own: **"Yes, merge piece F"**. Passed to the coordinator, which merges #451 at its turn (the CHANGELOG, PROGRESS and S9 page copy go in just before).
- 1 Dec, #451's turn (the coordinator, on Arnav's "Yes, merge piece F"): `main` still `ed55001`; piece F's CHANGELOG, PROGRESS and S9 page copy added; the full local check run; pushed. The coordinator merges pinned to the new head once CI is green.

#### Phone fix · Revenue's "How MRR moved" at 375px (3 Dec 2026)

Found on 3 Dec by the Wave 3 coordinator while walking S9's demo on `main` `fe00864`: point 5 (a phone) failed only on Revenue. At 375px the practice tour's "How MRR moved" table (Movement | October 2026 | November 2026 so far) is 422px wide, and the whole page slid sideways (462px). Blocks S9.5.2 ("Usable at phone width").

- 3 Dec, Arnav, in the coordinator session, multiple choice: **"Yes, fix it in a new session"** (a small fix: the table slides inside its own box; shown to him, then the usual checks and merge).
- Built in `stratiqai-v1-s9j` on `s9-j-revenue-phone`, cut from `fe00864` (CI green, run 46984537060). The folder `stratiqai-v1-s9i` was taken by the follow-up's worktree (`s9-i-saved-figures`), so the fix took the next letter.
- **The cause.** The table already sat in a sliding box (`overflow-x-auto`), and that box did slide. But the number buttons carry hidden screen-reader labels (`sr-only`, positioned absolutely), and a positioned label takes the nearest *positioned* box as its frame. The sliding box wasn't positioned, so the labels escaped it and widened the page. Customers, the table below, was fine because its box is a `.panel`, which is positioned.
- 3 Dec, the coordinator passed on Arnav's standing instruction for the night, given in its session before he went to sleep: **"For the remaining, you just select the recommended options, do the flow, and give me the output. As I am going to sleep now, you just do it step by step, flow by flow. Don't try to start more parallel sessions."** Under those words, the coordinator's call on the look: the smallest fix, where the table slides inside its own box at phone width, with no other change. **Arnav did not see it running tonight.** He sees it in the morning output: the screenshots `s9-phone-fix-revenue-375.jpg` and `s9-phone-fix-lab-375.jpg` in the group's notes folder, and the PR's "Test it yourself" list.
- **The fix**, wrapper classes only, no logic or wording:
  - Revenue's "How MRR moved" box gets `relative`;
  - the Decision Lab's cases table (Base, Best, Worst) had no sliding box at all. At 375px it is 498px wide inside `.panels` (`overflow: hidden`), so its last columns were cut off. It now slides in a `relative overflow-x-auto` box. Its section, a grid cell, gets `min-w-0`: a grid cell is as wide as its widest content unless told to shrink, and the first live check showed the new box still 498px wide;
  - Spending's statement table (`packages/ui/src/nova/statement.tsx`, where the table piece lives) gets `relative` on its sliding box. It fit, but had the same shape;
  - Memory's track record (`packages/ui/src/nova/pieces.tsx`, the "avoid" file) gets `relative`, and nothing else in that file. The coordinator was asked first (E43); its answer: **"A. You may add the one word `relative` … and nothing else in that file."** Parked S4's #402 also edits `pieces.tsx`: whichever lands second takes the other's change by a merge commit (E25).
- **The test** (`apps/app/src/app/(app)/tables-fit-a-phone.test.tsx`) renders every room of the practice tour and checks three rules for each table: it sits in a sliding box; that box (or a box inside it) is positioned; and in a `.panels` grid, its cell can shrink (`min-w-0`, or the cell is the sliding box). It failed before the fix on Revenue, the Decision Lab (twice: no box, then the cell), Spending and Memory, and passes after (4 tests).
- **Checked live at 375px** on this branch's own dev server (port 3002), after a clean restart (E51): the 11 tour rooms and the 11 real-run previews. Every page is exactly 375px wide, and each wide table slides inside its own box (Revenue 422 and 520 in 342; the Lab 498 in 294; Spending 1,360 in 294; Memory 391 in 294; Cash Forecast 640 in 342; Connections 560 in 342). At 1,440px nothing changed: every table fills its box and none slides. Before the fix, the same Revenue check on the coordinator's demo server (`fe00864`) measured the page at 462px, and adding `relative` there in the browser brought it to 375.
- Found in passing, not this fix: the tour menu's "Settings" opens a "page not found" page (`/design/app/settings`, 404).
- **A paid call slipped through (E68), reported to the coordinator for Arnav at once.** On port 3002, new to the browser pane, the saved mute didn't apply (it is kept per web address), so Nova's voice was on by default. Opening Revenue spoke its briefing card through ElevenLabs: one line, about 140 characters ("MRR is $17.2K so far this month. Cobalt Security and Ion Analytics cancelled on the 16th, and that's $3,600 a month. Everyone else renewed."), 216 KB of audio. The voice was turned off within seconds. The server was restarted with `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` blank in its own shell (the route then answers 204), and no other voice request was made.

#### Lessons to add (the phone fix)

- **Another session's dev server was used for a sweep and stopped.** The machine's commit memory (RAM plus page file) was at 0.1 GB of 31.7 GB, so this stream's own dev server couldn't start. The defect was then measured read-only on the coordinator's demo server (port 3000). That was fine for one page, but a page-by-page check then loaded about 20 pages through hidden frames, and the demo server stopped answering. The coordinator was told at once. Nothing of theirs was restarted or touched. Why: a shared server was used as a test bench on a machine with no room. Rule: another session's server is for one read-only look at a page, never a sweep. Before starting a server or a sweep, check commit memory (`FreeVirtualMemory`), not just free RAM; below about 1 GB, wait and say so.
- **A new worktree's dev server quit silently.** `next dev` printed "Ready" and exited (code 127) with no error under Turbopack. Only the webpack mode showed the real message: the environment was invalid, because a new worktree has no `.env.local`. Rule: in a new worktree, run `node scripts/setup-env.mjs` (it writes the gitignored `.env.local` from `..\.secrets\local.env`, printing no value) before the first dev server.
- **A new port spoke out loud through a paid service:** the paid voice line above. A new web address has no saved mute, so the voice starts on. Already in `10` as **E83**, written by the coordinator on 3 Dec: every dev server starts with the voice and Anthropic keys blank unless Arnav has said yes. Not repeated here.
- **A table can be cut off without the page sliding.** The Decision Lab's cases table had no sliding box. Inside `.panels` (`overflow: hidden`) it was clipped at 375px, so a "does the page slide sideways?" check passed it. Rule: a phone check measures each table against its own box (table width vs box width), not only the page's width.

#### Settings link fix · the tour's Settings opened "page not found" (3 Dec 2026)

Found by the phone fix (above): in the practice tour, the side menu's Settings opened "page not found" (`/design/app/settings`, 404). Stream `w4-s9-settings-link`, under the Wave 4 coordinator. Blocks S9.5.1 (honest states: a page, not an error).

- 3 Dec, Arnav, in the coordinator session: **"Yes, start the fix"**.
- Built in `stratiqai-v1-s9k` on `s9-k-tour-settings`, cut from `1d9548b` (#468; CI green, run 47109683663, read by the coordinator).
- **The cause.** The menu builds every link from the base of the place it sits in (the signed-in app has no base; the tour's is `/design/app`; the real-run preview's is `/design/real-run`). The tour's and the preview's lists of screens had every room but no `settings`, so Settings (in the menu and in search) fell through to "page not found". Every other menu link had its page in all three places. Signed in, `/settings` worked.
- **What the specs touch (E23, E49):** `e2e/app-auth.spec.ts` clicks the signed-in menu's Settings and expects a "Settings" heading (unchanged and still true); `e2e/app-tour.spec.ts` didn't visit Settings and now does (one line). Nothing deleted.
- Shown running on this branch's own dev server (port 3002, the voice and Anthropic keys blank, E83: the one voice request answered 204): the tour's Settings is the signed-in Settings page plus one line, "This is a made-up company, so there is nothing to change here. Sign in to manage your own team.", with Team leading to sign-in.
- 3 Dec, Arnav, multiple choice, after seeing it: **"Keep it as shown (Recommended)"**.
- **The fix** (`apps/app` only):
  - the Settings page moves into one piece (`(app)/settings/settings.tsx`), shown by the signed-in page and, with the made-up-company line, by the tour and the preview. It sits in a plain box, not a second `<main>` (the shell holds the page's one `<main>`); the signed-in page looks the same;
  - the menu's list of pages is named `MENU_PAGES` (search reads the same list);
  - the test `menu-links.test.tsx` checks every menu page has its page signed in, in the tour and in the preview, and that the tour's Settings says it's practice and sends Team to sign-in. 38 tests; it failed before the fix.
- **Checked live** on port 3002: all 12 menu pages answer 200 in the tour and in the preview (24 in all), a made-up page still answers 404, and signed-out `/settings` goes to sign-in. `e2e/app-tour.spec.ts` run locally against that server: 15 of 16 passed, Settings' accessibility check included.
- **Found in passing:** the tour's Decision Lab fails its accessibility check (`scrollable-region-focusable`): the cases table's sliding box from the phone fix (#466, `bf17745`) scrolls with nothing inside that can take focus, so the keyboard can't reach it. Reported to the coordinator.
- 3 Dec, Arnav, in the coordinator session, multiple choice: **"Yes, fix it in the same one (Recommended)"**. The coordinator's terms: `tabIndex={0}` and a name on the Lab's box; the same for any of #466's other boxes that can scroll (Memory's in `pieces.tsx` only after asking, E43); a test that every sliding table box is focusable and named; the tour spec 16/16.
- **The keyboard fix** (S9.5.3), test-first: `tables-fit-a-phone.test.tsx` gains a fourth rule (each sliding table box has `tabIndex={0}`, a name, and `role="region"` unless it is a `<section>`), with its own checker examples. It failed on every room with a table. The Lab's cases box ("Base, Best and Worst cases") and Revenue's "How MRR moved" are fixed.

#### Lessons to add (the Settings link fix)

- **The phone fix's sliding boxes never went through the tour's accessibility check.** #466 added a sliding box around the Decision Lab's cases table with nothing inside that can take focus. At desktop width it scrolls, and axe flags it (`scrollable-region-focusable`). Its "Test it yourself" list and its unit test checked widths, not the keyboard. The browser specs that would have caught it (`e2e/app-tour.spec.ts`) left CI on 30 Nov, and nobody ran them locally for #466. Rule: a change to a page's layout or markup runs the read-only tour specs locally (`app-tour`, `s2-checks`) before the push, against the stream's own server, and the PR says it did (builds on E49). A new sliding box gets `tabIndex={0}` and a name; the unit test now checks it.
