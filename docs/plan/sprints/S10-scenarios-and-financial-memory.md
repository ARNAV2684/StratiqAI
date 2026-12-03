> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S10-scenarios-and-financial-memory.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S10 · Scenarios and financial memory

[Master plan](../README.md) · [All sprints](README.md) · previous: [S9](S09-dashboard-on-real-numbers.md) · next: [S11](S11-grounded-ai-cfo-chat.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Scenarios and financial memory: try a Custom "what if" (from Nova's Decision Lab), watch the chart change, save it with a reason, and see every past change: who, when and why.

## Where it stands (30 Nov 2026)

Chunk A, the model page, merged 30 Nov ([#433](https://github.com/ARNAV2684/StratiqAI/pull/433), `034bef3`). **Wave 2: chunk B (the store, #436, in the cloud since 30 Nov) and chunk C (rules and trial runs, #441) are merged** by the `w2-s10` stream in `stratiqai-v1-s10b`, branch `s10-b-store`, on Arnav's go ("Yes, start it now", chunk B only). It holds the database token from B through D. Chunks C and D each need their own go, asked after B is shown. The screens come in Wave 3 (`../parallel-work-guide.md`).

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S8](S08-engine-v1-one-set-of-numbers.md), [S9](S09-dashboard-on-real-numbers.md) |
| **Needs from outside** | None. |
| **Sprints that need this one** | [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [S14](S14-hardening-and-trust.md) |
| **Note** | The screens start from Nova's Decision Lab and Memory page (S2). |

## Background (from Phase 4 · Engine and dashboard (S8, S9, S10))

The rule for this phase: **calculate once, save it, and let everything else read it.** The engine is pure TypeScript with no network or database calls inside it, so it can be tested against the signed answer key. Every result belongs to a saved run that is never overwritten. The dashboard, the email and the AI CFO all read the same run.

## The plan: goal, demo, chunks and blocks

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
| S10.1.3 | `BE` Rules on what founders may change: only Custom inputs (revenue growth, expense growth, caps, and a simple hire input since 20 Nov, S10.6.4) plus bank-account confirmation; no cash floor; no "save to base" in V1 | Server rejects anything else |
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

### S10.6 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S10.6.1 | `FE` Decision Lab on real runs: scenario card, KPI tiles vs Base, case rows, three-case chart, runway waterfall (look from S2.6.15); extends S10.3 | Matches the runs |
| S10.6.2 | `DEC` **Hires in Custom: decided 20 Nov, yes, a simple hire input** (Arnav chose "Yes, a simple hire input (Recommended)"; L19). A full multi-role hiring plan stays after V1 | Written |
| S10.6.3 | `BE` When a Custom change is saved with a reason, also save Nova's prediction for it (the run's projected runway and cash-zero month), so S12 can show "what happened" later | Stored with the decision event |
| S10.6.4 | `BE` Hires join the inputs a founder may change (extends S10.1.3); trial runs and saves handle them (S10.2) using the engine's hire input (S8.8.7) | The server accepts hire inputs and rejects anything else outside the list |
| S10.6.5 | `FE` Hire input in the Custom editor: how many people, monthly cost each, start month; the result reads "With 2 engineers from March, your money lasts until …" next to "right now" | Works on fixtures; the look comes from S2.6.22 |
| S10.6.6 | `TEST` A hire never changes Base, Best, Worst, the cards or current-number answers (extends S10.5.1); end to end: add a hire → trial → save with a reason → history shows it | Tests green |

## The walk: briefing, Arnav's words, what was done

### S10 · Scenarios and financial memory — briefing (30 Nov 2026)

#### In one line

A founder tries a "what if" (faster or slower growth, different caps, a hire), sees the chart move at once, saves it with a reason, and can always see every past change: who, when and why. The what-if never touches the real numbers.

#### What this sprint delivers

When S10 is done, the Decision Lab runs on the founder's own saved numbers:
- Base, Best and Worst are shown read-only, each with one line on how it is built.
- **Custom** has sliders for revenue growth, expense growth and the two caps, plus a simple hire input (how many people, monthly cost each, start month). Moving a slider redraws the chart straight away; nothing is saved.
- **Save with a reason** keeps that what-if as a new version, with a saved engine run behind it. Old versions are never changed or lost.
- **The Decisions history** lists every saved change, every dismissed alert and every confirmed bank account, with who, when and why.
- **Nova's prediction** is kept with each saved change (the runway month it projected), so S12 can later show "what we said would happen, and what did".
- Custom never changes a card, Base, Best, Worst or an answer about today's numbers. Tests prove it.

#### What already exists

- **The engine's forecast** (S8 chunk B, #423): Base, Best and Worst, the caps, the 24-month roll-forward, projected runway (`packages/engine/src/forecast.ts`, rules in `docs/engine/rules.md` section 11). Its "Custom (trial run)" rule is written there, but the code doesn't take Custom inputs yet.
- **Saved runs** (S8 chunk C, #424): `engine_runs` already allows the trigger `custom_saved` and has an `assumptions_version` column (today always `L13-L14`). `engine_results` allows only the scenarios Base, Best and Worst (and none), not Custom.
- **The read API** (S8 chunk E, #426): `packages/db/src/engine-runs/`.
- **The audit log** (S3.1.7): append-only, written by database triggers, never holds money values.
- **Nova's Decision Lab screen** (S2.6.15, `apps/app/src/app/(app)/lab/`), on the practice run, with the hire input's look (S2.6.22). The practice run lists a few made-up hires the screen picks from.
- **From S8 chunk F** (merged 30 Nov, #430): `computeCustomForecast`, Custom's trial roll-forward with its two rates (Base's when left out) and hire lines (S8.8.7, rules.md section 19). Not the two caps yet, and not saved with a run.
- **Not built:** everything in S10.1–S10.6, apart from the hire decision (S10.6.2, decided 20 Nov).

#### How it works (simple words)

1. **Two new records.** One keeps each version of the founder's what-if choices, with its reason and who saved it (`assumption_sets`). The other is the founder's history of decisions: a saved what-if, a dismissed alert, a confirmed bank account (`decision_events`). Both are only ever added to, never changed.
2. **A strict list of what may change.** The server accepts only the Custom inputs (growth, caps, hires) and a bank-account confirmation. Anything else is refused. There is no cash floor and no "make this my Base" in V1.
3. **Trying is free, saving is a decision.** While the founder drags a slider, the engine re-runs the forecast in memory on the server and returns just the Custom line (a trial run). Nothing is written. When they press save, the reason is required; the server writes the new version, the decision, Nova's prediction and a fresh saved engine run, together.
4. **Everything else reads the saved run.** The chart, the history and Nova (S11) read saved rows only. Screens never calculate (rule 6).

#### The chunks, by wave

Every block on this page is in exactly one chunk, checked one by one (lesson E31).

| Chunk | Wave | What | Blocks | On screen? |
|---|---|---|---|---|
| **A** · The model, on paper | 1 (now) | The design page for both records, the change rules, versions and reasons, and how Custom stays chart-only. Docs only | S10.4.3 | No |
| *(decided)* | — | Hires in Custom: yes, a simple hire input (Arnav, 20 Nov, L19) | S10.6.2 | — |
| **B** · The store | 2 | The two tables with their tests and types; every change also written to the audit log. **Database token, turn 2** | S10.1.1, S10.1.2, S10.1.4 | No |
| **C** · The rules and trial runs | 2 (after S8 F) | The server's list of what may change (with hires); the engine takes Custom inputs and returns the Custom line in memory; tests that Custom and hires never change Base, Best, Worst, a card or today's answers | S10.1.3, S10.6.4, S10.2.1, S10.5.1, backend half of S10.6.6 | No |
| **D** · Save with a reason | 2 | Save writes the version, the decision, Nova's prediction and a new saved run together; the read API for decisions that Nova uses in S11 and S12 | S10.2.2, S10.6.3, S10.4.2 | No |
| **E** · The scenarios page | 3 (after S11's chat screens) | Base, Best and Worst with their one-liners; the Custom editor with the live chart, "right now" beside "if I do this"; the hire input; the Decision Lab on real runs; the "Custom shows on this chart only" line | S10.3.1, S10.3.2, S10.3.4, S10.6.1, S10.6.5 | Yes: Arnav directs |
| **F** · Save, versions and history | 3 | The save box with a required reason, the version list, comparing two versions; the decisions timeline with its filters | S10.3.3, S10.4.1 | Yes: Arnav directs |
| **G** · End to end | 3 | Edit → trial → save with a reason → the history shows it → a new run exists, with and without a hire | S10.5.2, rest of S10.6.6 | No (tests) |

#### Running beside the other streams (no overlap)

- **In Wave 1, S10 edits only** this page and one new file, `docs/engine/assumptions.md`. It edits no existing `docs/engine` page (S8 F owns them) and no code.
- **Wave 2:** S10 owns `packages/engine`, `packages/jobs/src/engine` and a new `packages/db/src/decisions`, and holds the database token second (after S8 F, before S11).
- **Wave 3:** the screens take their turn after S11's chat screens, inside S9's shell.

#### Flaws and loose ends (each with a recommended fix)

1. **A saved Custom line has nowhere to live yet.** `engine_results` accepts only Base, Best and Worst, and the run contract says "Custom is chart-only, never saved". But a saved what-if shown later must come from a saved run (rule 6). Fix (Wave 2, chunk B): allow a `custom` scenario in saved results, read only by the scenarios chart; update the contract page then. Written up in the model page as an open point.
2. **A run started by a saved Custom becomes "the latest run".** Screens read the newest successful run. That's safe only if a `custom_saved` run reads the same fresh data as any other run, so its Base, Best, Worst and cards are identical. Fix: a Custom save always runs the full engine on today's data, plus the Custom line; chunk C's tests prove the cards don't move.
3. **The hire input's exact shape comes from S8 chunk F** (S8.8.7). Fix: the model page follows F's shape; chunk C starts only after F merges. *(F merged 30 Nov; the page follows its `HireLine`.)*
4. **Dismissals arrive later.** Dismissed alerts are written by S13 (S13.2.5, Wave 4). Fix: the decisions table allows that kind from the start, so S13 only adds rows.
5. **Nobody builds the "confirm this bank account" button yet.** S10.1.3 allows the confirmation, but no sprint page has the button. Fix: the model page defines the event; the button goes to whichever screen shows the bank-account notice (S9's Cash room or S13's action card). To place with the main session. *(30 Nov: S13's check catalogue makes it its `bank_account_to_confirm` item, answered yes or no. Left: the engine rule for using the answer.)*

#### What Arnav needs to decide or provide

- **"go"** for chunk A (the model page), asked on its own.
- **Three choices** for the model (asked as multiple choice): who may save a what-if; whether a saved what-if follows new numbers each night; how far back the history shows. Answered 30 Nov (below).
- Later, **his direction on the look** for chunks E and F.

#### Recommended next step

Chunk A: write the model page, so Wave 2 builds the tables from a design Arnav has seen.

#### Arnav's words

- 30 Nov, Arnav, on the four planning streams: "Start all, but don't merge until I say so." (Opens this stream; no merge without his separate yes.)
- 30 Nov, Arnav, multiple choice, after the briefing:
  - who may save a what-if: **"Owner and admins (Recommended)"**. Members and view-only people can try a what-if but not save it;
  - a saved what-if when new numbers arrive: **"Redraw on new numbers (Recommended)"**. Same choices on the fresh numbers, so every run saves the current Custom line; Nova's save-day prediction is kept as it was;
  - how far back the history shows: **"Everything, 20 at a time (Recommended)"**. Newest first, with "show more".
- 30 Nov, Arnav, asked on its own: **"Yes, go chunk A"** (the design page, S10.4.3; shown to him before anything is pushed or merged).
- 30 Nov, Arnav, after seeing the page: "Go as per brief just wait before merging but complete all the steps which are there before merging. I complete all the steps of each and everything. I just have to click Merge, and everything pushes to GitHub." (Push, PR, CI, `main` merged in, CHANGELOG and PROGRESS lines: all done; only the merge waits for him.)
- 30 Nov, Arnav, in the Wave 1 main session (relayed by it to this stream): "merge sequentially when pr ci checks are done". The merge yes for #433. The main session merges in order: #431 (S9), then #433, then #434.
- 30 Nov, Arnav, in the S9–S11 coordinator session (relayed by it), multiple choice on who builds S10's Wave 2 backend (B the store, C rules and trial runs, D save with a reason): **"A fresh session (Recommended)"**. This stream ends once #433 is merged. Nothing in Wave 2 starts until Arnav gives the go in the coordinator session.
- 30 Nov, Arnav, in the S9–S11 coordinator session, to a question saying yes starts a session that builds S10's first backend piece: **"Yes, start it now"**. Chunk B only: the two new records and their tests, shown to him before the next piece, nothing merged without his yes.
- 30 Nov, Arnav, in the `w2-s10` stream, multiple choice on chunk B's tests:
  - which rules the tests prove: **"All five below (Recommended)"**: other companies can't see it; nothing can be changed or deleted; only the Owner or an admin can be named as saving; every save lands in the audit log with no amounts; a saved what-if line holds forecast numbers only;
  - where they run: **"Use GitHub through our database."** (GitHub's throwaway database, nothing on his laptop, nothing in the cloud). In the same answer he asked for fresh Wave 2 sessions for S9 (from chunk C) and S11; passed to the coordinator, whose job it is.
- 30 Nov, Arnav, in the `w2-s10` stream, after his Test it yourself list for chunk B, asked "Have you run the Test it yourself list? May #436 merge?": **"Ran it, merge it"**. The merge yes for #436, passed to the coordinator, who merges in queue order.
- 30 Nov, Arnav, in the `w2-s10` stream, after a short brief of chunk C (the list of what may change with the proposed limits as a baseline, the caps in the engine's Custom, trial runs, the saved what-if redrawn on every run, the chart-only tests), asked on its own: **"Yes, start chunk C"**.
- 30 Nov, Arnav, multiple choice on chunk C's tests: **"All four below (Recommended)"**: only the allowed changes pass (inside the limits) and anything else is refused in plain words; a what-if never moves a real number (made-up companies and what-ifs, with and without hires, plus hand-worked cap examples); a trial run on a saved run's figures equals the line a full run saves, fast enough for a slider; every new run redraws the latest saved what-if.
- 30 Nov, Arnav, after #436 merged, asked whether chunk B's database change may go to the cloud (two new empty records and the what-if rule; nothing existing changes): **"Yes, apply it to the cloud"**.
- 30 Nov, Arnav, on #440 (chunk B's cloud follow-up): asked to run its Test it yourself list, "you run it and give me report here"; after the report (all four checks passed), asked "May #440 merge?": **"Yes, merge it"**.
- 30 Nov, Arnav, on #441 (chunk C), asked for his merge yes: **"Ran it, merge it"**, then straight after: **"You run it here give audit and if everything is fine merge it."** So this stream ran his list, audited it and merged #441 itself on green (the coordinator told first).
- 30 Nov, Arnav, in the `w2-s10` stream, on "Shall I brief you on chunk D before asking for its go?": **"Brief me on D first"**. After the brief (save all or nothing with the version, the decision, Nova's prediction and a new run; the read API for Nova; one new database function under the token S10 holds), asked on its own: **"Yes, start chunk D"**.
- 30 Nov, Arnav, multiple choice on chunk D's test points: **"All five below (Recommended)"**: the save step in the database (all together or nothing; owner and admins only; a taken version refused); the server's save (checks, the full engine on today's numbers, one retry on a clash, refused saves logged); the prediction worked out by hand on the practice company; the saved run's Base, Best and Worst identical to a run with no what-if, with the what-if line there too; Nova's read side (typed shapes, 20 at a time newest first, never another company's rows).
- 30 Nov, Arnav, after the review, the full checks and his Test it yourself list, asked whether to push: **"check all the cases here and if everything is fine merge it"**. So this stream pushed (#445), ran his list (51 and 53 passed), audited the diff, merged `main` `a7aae71` in after its CI went green, read #445's CI (pass, pgTAP `0019` ok) and merged #445 itself, the coordinator confirming first.
- 30 Nov, Arnav, in the coordinator session (relayed): "Currently, S10 and S9 are working, and after completing their work (whatever they are working on), stop them." So nothing starts after chunk D: no chunk E briefing; the cloud apply of `20261130144153` only on his own yes here.

- 2 Dec, Arnav, in the coordinator session (relayed), on S10 saving three numbers S9's screens need: **"Yes, all three now"** (the runway danger line, monthly MRR growth, each forecast month's confidence). Built here as chunk E0.
- 2 Dec, Arnav, in the coordinator session (relayed), the go for the screens: "After the chat PJ completes and you merge it, start S10 in the new session. The work of S10". Opens the `w3-s10-screens` stream (chunks E, F, G) after #460 merged (`main` `b02642b`, CI run 46931386903 green); each chunk still needs his own go in that stream.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, multiple choice after the screens briefing:
  - the editor's limits: **"Keep these limits (Recommended)"**. Growth −50% to +50% a month (revenue and expenses), each cap 0% to 50%, up to 5 hire lines of 1–50 people at $0–$100,000 a month each. These were chunk C's working baseline; they are now decided;
  - the Decision Lab's "Ask Nova about this" (Nova can't answer what-ifs until S11's scenario tools): **"Hide it until Nova can answer (Recommended)"**. It comes back when Nova learns what-ifs;
  - how he directs the look: **"Start from today's page, show you running (Recommended)"**. Keep today's layout (card, case rows, chart, waterfall), add the sliders and real numbers, show it on the practice tour before anything is pushed.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, asked on its own (the question said a yes starts building now; no option marked recommended): **"Yes, start chunk E now"**. Chunk E only; shown to him running on the practice tour before anything is pushed.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, after seeing chunk E running on the practice tour (the editor, live trial runs, the chart, the waterfall), asked how the page should look before it goes up: **"Looks good as is"**.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, after the coordinator's scope check of `524fbd4`, asked whether to push chunk E and open its pull request: **"Yes, push and open it"**. PR [#461](https://github.com/ARNAV2684/StratiqAI/pull/461). The merge waits for his own yes.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, multiple choice after chunk F's briefing (while GitHub Actions was down and #461 had no CI run; the coordinator said to carry on with F's briefing):
  - the reason's length: **"3 to 500 characters (Recommended)"**. Chunk D's working rule, now decided;
  - saving the same what-if again: **"Refuse it, say nothing changed (Recommended)"** ("Nothing has changed since version N."). Chunk D's proposal, now decided;
  - where the decisions history lives: **"On the Memory page, at the top (Recommended)"**. Nova's memories and track record stay below it;
  - people who can't save (members, view-only): **"The box, greyed, with a note (Recommended)"** ("Only the owner and admins can save a what-if.");
  - the saved versions and comparing two: **"On the what-if page, below Nova's read (Recommended)"**.
- 2 Dec, Arnav, asked on its own (the question said a yes starts building now; no option marked recommended): **"Yes, start chunk F now"**. Chunk F only, built on top of chunk E; shown to him running before anything is pushed. Not covered: the practice tour saves nothing ("Practice tour: saving is off."), as said in the briefing.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, after seeing chunk F running on the practice tour (the greyed save box, Saved versions, "Your decisions" at the top of Memory) and the coordinator's scope check of `3575b95`, asked how it should look before it goes up: **"Looks good as is"**. The "Nova's memories" rename of the not-ready card went with it.
- 2 Dec, Arnav, asked whether to push chunk F and open its pull request against `main` (with chunk E's commits until #461 merges): **"Yes, push and open it"**. The merge waits for his own yes; the order stays #461, #462, then F.
- 2 Dec, Arnav, in the `w3-s10-screens` stream, after #463 merged (`116c23a`), multiple choice after chunk G's brief (the test must save, so it can't use the cloud database, and browser tests left CI on 30 Nov): **"Ready for CI, off for now (Recommended)"**. The browser test is written for CI's throwaway database, makes its own test company, skips anywhere else and stays off until browser tests return to CI; his hand list covers the same road on Sandbox Co.
- 2 Dec, Arnav, asked on its own once `main` was green on `a57c1da` (the question said a yes starts building now; no option marked recommended): **"Yes, start chunk G now"**. Chunk G only, from `a57c1da`, shown to him before anything is pushed.
- 2 Dec, Arnav, after the coordinator's scope check of `8f77184` (with its guard), asked whether to push chunk G and open its pull request against `main`: **"Yes, push and open it"**. The merge waits for his own yes.
- 2 Dec, Arnav, in the `w2-s10` stream, after the brief, multiple choice: the proof **"Add to the answer key (Recommended)"** (the separate program works the three out too, the practice tour copies them; new rows only); MRR growth **"Complete months only (Recommended)"**; the test points **"All three below (Recommended)"** (the engine equals the answer key; hand-worked edge cases: no danger line when not burning cash, no growth after zero MRR, every month lower confidence under 6 months of history, month 13 on otherwise; the practice tour carries them and no existing number changes).

#### Done after "go"

- **Chunk A (S10.4.3), 30 Nov:** `docs/engine/assumptions.md` written in the worktree `stratiqai-v1-s10` (branch `s10-a-assumptions-model`, cut from `main` `c06d27f` after its CI run 46307444880 went green). It covers: what founders may change (with proposed limits, not decided), the roles (Arnav's "Owner and admins"), trial runs, save with a reason, Nova's frozen prediction, versions (`L13-L14+custom.v<n>`), the seven chart-only guards with their tests, the two tables' columns, who reads and writes, the audit log (the person named through the server's `x-sq-actor` header), the decisions read API (20 at a time), the block-to-chunk map, and ten open points for Wave 2. Shown to Arnav. The first installs crashed: the machine's memory was full (0.9 GB of 31.7 GB left), and nothing was stopped to make room. The install went through later with Node's memory capped.
- **Chunk A, after S8 chunk F merged (#430, `main` `1bf3d1e`):** the engine docs re-read on the main session's word. F added `computeCustomForecast` (Custom's rates, Base's when left out, and hire lines; rules.md section 19), so the page now says the engine's Custom still lacks the two caps and isn't saved with a run (open points 3 and 4), and the hire limits follow F's `HireLine`. Committed (`S10.4.3`), `main` merged in by a merge commit, CHANGELOG and PROGRESS lines added, this page copied into `docs/plan/`. Everything up to the merge is done on Arnav's word; the merge waits for his click.
- **The pull request:** [#433](https://github.com/ARNAV2684/StratiqAI/pull/433), CI green on its first push (run 46382904468). `main` moved again (#432, S8 closed, `a5d1b73`) and was merged in the same way; the founder word list's "Custom" row (source "Trial run") is now open point 2's last line. The full local checks were run again before each push. The last push (`643e9dd`) is green too (run 46384922685) and GitHub shows it ready to merge, on `main` `a5d1b73` (its own CI green, run 46384446478). Only Arnav's merge click is left.
- **`main` moved again** (#428, S13's check list, `d70fbe1`) and was merged in on the main session's word. S13's catalogue asks the bank-account question as its `bank_account_to_confirm` item, answered yes or no, so the page now records the answer (yes or no) and loose end 5 is half settled: the button is S13's; how the answer feeds the engine is still to place. That push was green too (run 46388158060). Then `main` moved to `bbf077b` (#429, S11's brain); after its own CI went green (run 46390890158) it was merged in the same way. A hand-over note went to the Wave 1 main session for the fresh S9–S11 coordinator.
- **Chunk B (S10.1.1, S10.1.2, S10.1.4), 30 Nov:** worktree `stratiqai-v1-s10b`, branch `s10-b-store`, cut from `main` `70efb2b` after its CI run 46395777611 went green. Built test-first at Arnav's seams: the migration `assumptions_and_decisions` (`assumption_sets`, `decision_events`, the owner-or-admin check on insert, never changed or deleted, the audit trigger, `custom` in `engine_results` for the forecast's numbers only), pgTAP `0018` (42 checks, CI only) and the `0011` sweep's fixture rows, the hand-written types, and `packages/db/src/decisions` (the shared lists; a local test holds them to the migration and to the engine's Base rows). Docs: `docs/engine/README.md` (index lines for `checks.md` and `assumptions.md`, and the store's section), the data dictionary (the coordinator's OK) and `assumptions.md` open points 1 and 10 marked done.
- **Chunk B, review and push, 30 Nov:** a second reader went through the SQL twice. Fixed: the server's key could still truncate both tables (now it may only add and read, and a truncate is refused for everyone); the audit could name a different person from the row (the server's `x-sq-actor` must now be the person named); the role tests now hit the role rule, not the header check; two indexes now cover the new links. `main` `034bef3` (#433, green run 46398876566) merged in. Full local checks forced: 36 of 36, import walls clean, scripts 59 of 59. Shown to Arnav with his Test it yourself list; Arnav: **"Yes, push and open it"**. PR [#436](https://github.com/ARNAV2684/StratiqAI/pull/436); CI green on its first run (46402145215: pgTAP `0018` and `0011` ok, 251 database checks pass). Not merged: that waits for his separate yes, after he has run the list.
- **Chunk C (S10.1.3, S10.6.4, S10.2.1, S10.5.1, backend half of S10.6.6), 30 Nov:** worktree `stratiqai-v1-s10c`, branch `s10-c-rules`, stacked on `s10-b-store` (B's merge comes in by a merge commit). Built test-first at Arnav's seams: Custom's two caps in the engine; the what-if line inside a full run (`custom` rows with each month's hire cost; Base, Best, Worst and every card unchanged, proved on 200 practice what-ifs and 2,000 made-up companies); `checkWhatIf` with the design's proposed limits as a working baseline (Arnav settles them in Wave 3) and plain-English refusals; `trialRun` on the latest saved run's figures (equals the full run's line, a typical trial under 50 ms); the run job redraws the newest saved version (`L13-L14+custom.v<n>`); drill-down for the what-if line. A second reader found two real problems, both handled: a run with `custom` rows would break S9's run reader in `apps/app` (raised with the coordinator for S9; chunk C's merge waits for that fix), and an extreme saved what-if could sink a whole run (now it is skipped and the real run is saved). `main` `7d8206b` (with B) merged in. Full forced checks green (one earlier run crashed out of memory in `@stratiq/email`, E37; the rerun one task at a time finished). Shown to Arnav with his Test it yourself list; Arnav: **"Yes, push and open it"**. PR [#441](https://github.com/ARNAV2684/StratiqAI/pull/441). After S9's #439 (the `custom` fix in `apps/app`) and #440 merged, `main` `e9d17f8` was merged in; this stream ran Arnav's list (decisions 31 passed, engine 189 passed, forced turbo 36 of 36) and audited the diff (only S10's folders, the CHANGELOG/PROGRESS lines, the page copy and the agreed export line). CI green at `0f7cfa4` (run 46419227550). **Merged 30 Nov as `15be2f2`** by this stream, on Arnav's words above; `main`'s own CI on it green (run 46419920898).
- **Chunk B in the cloud, 30 Nov:** applied to `ozwccwjbsytxbxsdtzmx` after `main`'s CI on `7d8206b` went green; the cloud stamped `20261130112006`. Advisors: nothing new (two "unused index" notes on the new, empty table). Follow-up PR [#440](https://github.com/ARNAV2684/StratiqAI/pull/440): the file renamed to that version, the types from the cloud, the runbook row. Arnav asked me to run its Test it yourself list ("you run it and give me report here"): all four checks passed (the two empty tables with RLS on, the migration listed, the rename with no change inside, CI green). Merged 30 Nov as `de40734` on his "Yes, merge it": the repo and the cloud agree again.
- **Chunk D (S10.2.2, S10.6.3, S10.4.2), 30 Nov:** worktree `stratiqai-v1-s10d`, branch `s10-d-save`, cut from `main` `15be2f2` (green run 46419920898); the coordinator told before the migration (database token held for D). Built test-first at Arnav's test points: migration `20261130144153_save_custom_change` (`save_custom_change`: the version, the run and the history entry with the reason and the changed inputs' names, all or nothing; owner or admin and the same person as `x-sq-actor`; saves of one company wait for each other, a taken version refused with `40001`; Nova's prediction read by the database from the run) and pgTAP `0019` (31 checks, CI only); `saveWhatIf` in `packages/jobs/src/engine` (checks, the full engine on today's numbers, one retry, refused saves in the audit log with no values; a save that changes nothing is refused, proposed for Arnav to confirm in Wave 3); `decisionReads(db)` in `@stratiq/db/decisions`. By hand on the practice company: a flat what-if (0% growth both ways, no hires) runs out of money in September 2027, lowest −$949,618.29 in October 2028. Docs: engine README section, assumptions.md, dictionary, CHANGELOG, PROGRESS. Not done here: the server route (chunk F) and exporting the save from `@stratiq/jobs` (`src/index.ts` is outside S10's folders).
- **Chunk D, review, 30 Nov:** a second reader found no must-fix. Fixed: only the save's own `40001` counts as a clash (a duplicate key is a real fault, never answered as "someone just saved"); the save refuses a call that doesn't name the person in its `x-sq-actor` header; a first save that is just Base is refused, and a retry stops if the other person saved the very same choices; the answer says which version it was saved after (`savedAfterVersion`), for the screen; a fixed pick of the runway status row; pgTAP `0019` now 34 checks (no header, a failed run, inputs that aren't an object). `main` `acfa53d` (#442) and `8926dd9` (#443) merged in by merge commits on the coordinator's word (both green first). Left for later, written down: a nightly run that reads the what-if just before a save commits can label the latest run with the older version until the next run (cards unaffected); `predictions` has no "show more" yet (100 at most); the engine-run reads (S9's) accept any scenario name.
- **Chunk D merged, 30 Nov:** PR [#445](https://github.com/ARNAV2684/StratiqAI/pull/445), CI green at `8b6364f` (run 46449979873: pgTAP `0019` ok, 285 database checks pass), with `main` `a7aae71` (#444, green run 46448724179) merged in. **Merged as `6872747`** by this stream on Arnav's words above. Not applied to the cloud: that waits for his own yes. The database token stays with S10 until then.
- **Chunk D in the cloud, 30 Nov:** on Arnav's **"Yes, apply it"** (asked on its own after the merge), applied to `ozwccwjbsytxbxsdtzmx` after `main`'s CI on `6872747` went green (run 46450865352); the cloud stamped `20261130154613`. Checked: the migration list shows it after `20261130112006`; only the server's key can run `save_custom_change` and `private.run_line_prediction` (signed-in and signed-out people can't); the cloud's generated types equal the repo's (only the header line differs). Advisors: security nothing new (the same three server-only INFO notes and two auth warnings); performance only "unused index" notes, among them the two on the still-empty `decision_events`, and three older "unindexed foreign key" notes on S6/S7 tables, none from this change. Left: the file's name in the repo (`20261130144153`) differs from the cloud's version, like chunk B before #440; renaming it and the runbook row is a small follow-up PR, on Arnav's word.
- **Chunk D's cloud follow-up, 30 Nov:** on Arnav's **"Yes, open it"**, PR [#447](https://github.com/ARNAV2684/StratiqAI/pull/447): the file renamed to `20261130154613` (nothing inside changed), the runbook row, the docs' number, a CHANGELOG line; `main` `1b4b09b` (#446) merged in; CI green at `5cf9b68` (run 46455476981). On his **"Yes, merge it"**, and the coordinator's check, **merged as `ece23f1`**: the repo and the cloud agree again. The database token went back to the coordinator (now S11's). S10 stops here, as Arnav asked; chunks E–G are Wave 3.
- **Chunk E0 (three figures for S9's screens), 2 Dec:** worktree `stratiqai-v1-s10e0`, branch `s10-e0-three-numbers`, cut from `main` `2ec4c9d` (green run 46608033697). Built test-first at Arnav's test points: `runway_danger_cash` (3 × the 6-month average Net Cash Burn; none when not burning cash), `mrr_growth` (complete months from the second, bp; none after zero MRR) and `forecast_lower_confidence` (one flag per forecast month, the same for every case) in `packages/engine/src/screen-figures.ts`, saved by every run, with their drill-down parents. On the coordinator's grants (these three only): the separate answer-key program works them out too (48 new rows, 2,353 in all, no existing row changed; the golden test matches every row), the metric map has three entries and their pages, and `pnpm mock-run:build` copied them into the practice run (its facts didn't move). Practice company: danger line $225,647.13, +100% MRR growth in December 2024, lower confidence from November 2027. No database change; rules version unchanged. A second reader found no must-fix; fixed: the MRR growth rule moved to rules.md section 5, a true rounding tie and a real "out of cash" case in the tests. Raised for S9 through the coordinator: the read API's status label for the danger line with no history, its own copy of the confidence rule, and the practice-facts builder's danger line without a "not burning" guard. Local checks forced, one task at a time (E37: an earlier run crashed out of memory in `@stratiq/email`, whose 20 tests pass alone): 36 of 36, import walls clean, scripts 69. Commits `93c62b4`, `841dc31`, `721aa80`.
- **Chunk E0 merged, 2 Dec:** Arnav, relayed by the coordinator: "so first finish wave 2 completely and tell me then report me then we will start wave 3 in seperate flow so dont touch any component of wave 3 until i say so". So E0 was pushed as PR [#454](https://github.com/ARNAV2684/StratiqAI/pull/454), with `main` `9b4f80c` (S9 G) and `0b440b9` (#453) merged in after their CI went green (`pnpm mock-run:build` re-run after the first merge changed nothing). Arnav then said **"Yes, push"** (already pushed) and, after his Test it yourself list was run here (16 and 4 passed), **"Yes, merge it"**. CI green at `7c5a847` (run 46740881020); with the coordinator's check, **merged as `7bda96f`**. No cloud step (no migration). S10 has no Wave 2 work left and stops; nothing from Wave 3 until Arnav says so.

- **Chunk E (S10.3.1, S10.3.2, S10.3.4, S10.6.1, S10.6.5), 2 Dec, Wave 3:** worktree `stratiqai-v1-s10e`, branch `s10-e-scenarios-page`, cut from `main` `b02642b` after its CI run 46931386903 was read green. Built on Arnav's choices above, in `apps/app` only:
  - **the trial door** `POST /api/what-if/trial` (`{ whatIf, practice? }`): the tour reads the practice run, a signed-in member their own company's latest run with their own client; 240 a minute per person; nothing saved, nothing in the history or audit log. `lib/what-if/trial.ts` runs `trialRun` once for the whole what-if and once per step (today, growth, caps, hires) for the runway waterfall; the only arithmetic is the whole months between two of the engine's own counts, as the practice facts' hire waterfall did;
  - **the page** (`lab/`): the hire input now takes any number of people (1–50), any monthly cost ($0–$100,000) and any forecast month, up to 5 lines; revenue and expense growth sliders (−50% to +50%, "Follows Base" with Base's saved rate, "Back to Base"); the two caps (0–50%, "Standard is 20%/10%"); "Start again from Base". The card puts "if I do this" beside "Right now" (money runs out, months of money, lowest cash); the chart draws the Custom line; the cases table's Custom row is complete (lowest cash and cash-flow positive no longer "Arrives with S10"); each case has its one line on how it is built, with its saved rates; "Custom shows on this chart only" sits under the chart key; the "Ask Nova about this" button is gone (Arnav's choice); saving stays a toast until chunk F;
  - **real companies** get the page too (the "not ready yet" gate on the practice facts is gone; only a run with no forecast sees "A what-if starts from your forecast…");
  - **tests:** `lib/what-if/trial.test.ts` (11, on the practice run; expected values from the answer key and from the practice facts' separately worked hire what-ifs, all matched on the first run); `pages-on-real-run.test.tsx` now counts the Lab with the pages that work on a real run; `e2e/app-tour.spec.ts`'s hire step types 3 into the number box instead of pressing "3" (nothing deleted, E23/E49).
  - Checked on a dev server for this worktree (port 3000), practice tour, stand-in only and the voice and AI keys blanked in this worktree's `.env.local`: 3 people from March 2027 → July 2027 (13, −4, 9); +50% revenue growth → more than 24 months; no console errors. Arnav's list: [w3-s10-screens-chunk-e-test-it-yourself.md](w3-s10-screens-chunk-e-test-it-yourself.md).
  - **File call (coordinator, 2 Dec), done:** `WHAT_IF_LIMITS`' comment in `packages/db/src/decisions/rules.ts` and the limits wording in `docs/engine/assumptions.md` now say the editor's limits are Arnav's ("Keep these limits (Recommended)", 2 Dec); comment and docs only, no value changed; the reason's length (3–500) stays proposed for chunk F. The coordinator also confirmed: `api/nova/ask/route.ts` goes to w3-s11-tools for its few lines; the Lab's "Ask Nova about this" button stays S10's, put back on Arnav's word once Nova's hire piece lands.
  - **Full local checks** (one task at a time, E57): format clean; lint and typecheck 24 of 24; tests 12 of 12 packages (app 54 files); scripts 69 of 69. Local commits `c06dfc4` (S10.3.2, the trial door), `e12aa78` (S10.6.1, the page), `6db68b8` (S10.1.3, the limits wording). Nothing pushed: shown to Arnav first, for his direction on the look.

- **Chunk F (S10.3.3, S10.4.1), 2 Dec, Wave 3:** worktree `stratiqai-v1-s10f`, branch `s10-f-save-and-history`, stacked on chunk E (`524fbd4`, #461 not yet merged; `main` comes in by a merge commit once it is). Built on Arnav's five answers above, in `apps/app`, plus the coordinator's file calls:
  - **three doors:** `POST /api/what-if/save` (`saveWhatIf` with `saveWhatIfDeps` on the server key naming the person in `x-sq-actor`; the person and company come from the session only, never the body; the tour refused "Practice tour: saving is off."; 10 a minute), `GET /api/what-if/versions` (20 at a time, with Nova's prediction from each save day and whether this person may save) and `GET /api/decisions` (the history by filter, 20 at a time with a cursor), both read with the member's own client;
  - **the what-if page:** the save box (reason 3–500, "Saved as version N." with Nova's prediction; greyed with "Only the owner and admins can save a what-if." for members and viewers); **Saved versions** below Nova's read (who, when, why, Nova's prediction, "In use", "Open in the editor", tick two to compare side by side, "Show more"); the editor opens on the version in use when one is saved;
  - **Memory:** **Your decisions** at the top (All, What-ifs saved, Alerts dismissed, Bank accounts; who, when, why, "Changed …", Nova's prediction; "A former teammate" for someone who left); the real-company "Your decisions" not-ready card became "Nova's memories" (copy for Arnav's review);
  - **file calls (coordinator, 2 Dec):** `packages/jobs/src/index.ts` exports `saveWhatIf`, `SaveWhatIfOutcome`, `saveWhatIfDeps` (two lines); wording only in `rules.ts`, `assumptions.md` and `save-what-if.ts`' header (the reason's length and the "nothing changed" refusal are Arnav's now); condition met: a test proves a body naming another person or company is ignored, and that no client file imports `@stratiq/jobs` (the save route is `server-only`);
  - **tests:** `lib/what-if/history.test.ts` (who, versions, changes in words, the save reply), `save-request.test.ts` (the session-only person; jobs stays on the server); app tests 59 + these. Checked on a dev server on port 3002 (E's server on 3000 left running for Arnav's demo, on the coordinator's word): the tour's greyed save box and empty versions, Memory's "Your decisions" with its filters; the save door refuses the tour and a signed-out caller. A real save needs a signed-in owner or admin: Arnav's list, steps 6–13 on Sandbox Co ([w3-s10-screens-chunk-f-test-it-yourself.md](w3-s10-screens-chunk-f-test-it-yourself.md)).
- **Chunk G (S10.5.2, rest of S10.6.6), 2 Dec, Wave 3:** worktree `stratiqai-v1-s10g`, branch `s10-g-end-to-end`, from `main` `a57c1da` (E, F and S11's K merged; `main`'s CI green, run 46949924842). Built on Arnav's "Ready for CI, off for now (Recommended)":
  - **`e2e/s10-what-if-journey.spec.ts`**, two tests in order. It makes its own test company each time with the server key from CI's env: an owner login, the practice books loaded into it (`scripts/fixtures/load-practice-company.mjs --company`, which refuses anything but a test company) and one engine run as the nightly job makes it (`runEngineForCompany`, imported from `packages/jobs` source, read only). **With a hire:** 3 people at $15,000 → the trial answers, the waterfall's Hires step, still one run → save with a reason → "Saved as version 1." → Saved versions (In use) → a second run, `custom_saved`, whose every figure but the `custom` line equals the first run's → Memory's "Your decisions" → the Command Center's headline and its Base/Worst line unchanged. **Without a hire:** the editor opens on version 1 → remove the hire, revenue growth +5% → "Saved as version 2." → both versions, compared side by side → a third run, Base/Best/Worst still equal to the first run's → Memory newest first, "revenue growth" and "hires" changed, the filters → the headline still unchanged;
  - **the guard (coordinator's condition, 2 Dec):** before any write, the setup refuses every database address but CI's local stack (`127.0.0.1`, `localhost`, `[::1]`), so it can never write to the cloud project even with its keys in someone's env; it reads only the root `.env.local` and the process env, never `..\.secrets`, and hands the fixture loader the same checked address and key. Its own test runs everywhere (no browser, no database) and passed here; run with `CI=1` and the cloud address in the env, the road stopped at the guard before writing anything;
  - skipped anywhere but CI (`test.skip(!process.env.CI)`): it saves for good, so never on the cloud project; browser tests are out of CI since 30 Nov, so it waits there until they come back. No change to `playwright.config.ts`, `.github/`, `supabase/` or the app;
  - checked here: Prettier, a strict type check of the spec (`tsc --strict --noUncheckedIndexedAccess`, clean) and `playwright test --list` (both tests load with their imports). Not run against a database (by design). Arnav's list for the same road on Sandbox Co: [w3-s10-screens-chunk-g-test-it-yourself.md](w3-s10-screens-chunk-g-test-it-yourself.md);
  - on the way: installing G's packages crashed with the machine nearly out of memory (about 870 MB free to commit). Arnav: "Stop F's server on 3002 (Recommended)"; only that server (from `stratiqai-v1-s10f`) was stopped, E's on 3000 left running.

#### S10 closed (3 Dec 2026)

- **Arnav, 3 Dec, in the Wave 3 coordinator session:** "So you do these demos and test on your own, and tell me. If everything passes, you close all these three links." After the report and the Sandbox Co finding, asked on its own: **"Close S10 now (Recommended)"**, on its tests, with the hand check of saving written down. That is S10's "Move to the next sprint".
- **The demo, run by the coordinator on `main` `fe00864`** (practice tour, nothing charged):
  1. pass: Base, Best and Worst are shown read-only, each with its one-liner and rates.
  2. pass: 3 hires gives July 2027 (waterfall 13 −4 9); revenue +10% a month gives September 2027 (13 +11 −13 = 11); a first-year cap of 5% gives August 2027 (Caps −8). Each update came at once, with nothing saved.
  3. and 4. not hand-tested. Sandbox Co has no saved engine run ("Still reading your books"), because no live sync writes `data_coverage` (E82). They are covered by pgTAP `0019` (34 checks), chunk D's and F's unit tests, and the end-to-end spec waiting for CI's browser tests. The tour shows the save box off and Memory's "Your decisions" with its tour note.
  5. pass on the tour: Base, Best and Worst never moved, and the Command Center headline stayed November 2027.
- **Left for later:**
  - chunk F's steps 6–13 and chunk G's list on Sandbox Co, once it has numbers. That waits for the sync fix (proposed session "Syncs write data coverage, Sandbox Co gets numbers", on Arnav's "Yes, fix it in a new session");
  - the Decision Lab's "Ask Nova about this" stays hidden (Arnav, 3 Dec: "Leave it hidden for now").
- **Lessons:** the five below not yet in `10` were copied there as E77–E81.

#### After the close

- **Two accessibility fixes on the Decision Lab (S10.6.1), 3 Dec, stream `w4-s10-lab-a11y`.** The Settings-link fix (S9, #471) ran the read-only accessibility spec and found three Lab failures from chunks E and F (`e12aa78`, `213fec0`). Arnav, in the Wave 4 coordinator session: **"Yes, start the fix"**. Worktree `stratiqai-v1-s10h`, branch `s10-h-lab-a11y`, cut from `main` `24aae95` after #471 merged and its CI went green (run 47116846064), then moved to `88a5082` (#472).
  - **The lists of problems** (a what-if that can't be tried, a save that's refused) were `<ul role="alert">`: the role made them no longer lists, so their items failed `listitem`. Now one Lab-local `Problems` box: `role="alert"` on a box that is always on the page, a plain list inside it only when there is something to say. Nothing changes on screen.
  - **The save box's note** ("Practice tour: saving is off.", "Only the owner and admins can save a what-if.", "A new version…") sat inside the greyed box (Arnav, 2 Dec: "The box, greyed, with a note"); greyed muted text fell under 4.5:1 in the dark look. Shown to Arnav running, both looks, before and after; Arnav, multiple choice: **"Note clearer, rest greyed (Recommended)"**. Now the reason box and the Save button are greyed and the note isn't. The grey sits on a box around the button: on the button itself it would replace a disabled button's own fade (0.55) and make it brighter than before; caught in the before/after pictures and fixed before anything was committed.
  - **Tests:** `lab-a11y.test.tsx` (7: the live box and plain list, the empty box, both Lab files use it, the note outside the grey in each "off" state, nothing greyed when saving is on, the button's own fade kept); 4 of 7 fail on `main`'s files. The tour's two read-only accessibility specs (`s2-checks`, `app-tour`) on `main` `88a5082`: 79 passed, 3 failed (exactly the three Lab cases: real-run Paper and Graphite `listitem`, the tour's Graphite `color-contrast`); with the fix, on a freshly started server, 82 passed, none failed (the tour's hire step too). Ports 3002 and 3003 checked free after.
  - On the way: twice a fresh dev server on 3002 reloaded the page in a loop (a "Compiled" after every load) when the browser pane opened a Lab page first; a clean restart with the pages first loaded by `curl` didn't loop (lesson below). `TaskStop` left Next's child on 3002 every time, ended by its PID tree after reading that it was this worktree's (E79).
  - Checked running for Arnav's list: on the tour, 0 people shows "Hire line 1: 1 to 50 people." in red inside the live box, and 3 people clears it ("…lasts until July 2027"); the real-run preview's Lab shows "Sign in first." in red and no save box.
  - **Left open:** the real-run preview's Lab can't try a what-if: the trial door (`/api/what-if/trial`, outside `lab/`) answers "Sign in first." because the preview has no signed-in person and isn't the practice run, so the card shows that line in red where the numbers would be. Expected from chunk E's door, but it reads like an error on a preview. Placing it (a preview note, or letting the preview's trial read its own made-up run) is a separate decision for Arnav.

#### Left open

- The five loose ends above, until the model page settles them or places them.

#### Lessons to add

- **30 Nov · `pnpm install` died out of memory three times in the S10 worktree** ("Fatal JavaScript out of memory: MemoryChunk allocation failed"). Six or more Claude sessions were open, and the machine's commit memory was down to 0.8–1.4 GB free of 31.7 GB. Not a code failure. What worked: `NODE_OPTIONS=--max-old-space-size=768` for the install and the git hooks, and turbo at `--concurrency=2` for the checks (E37). Nothing was stopped to make room. **Rule:** when an install or hook dies out of memory, cap Node's heap and retry. Never stop another session's processes. Wait if it still fails.
- **30 Nov · w2-s10 told the coordinator #441's CI was green before reading it; it had failed.** The background watch had finished, and its result line said `fail`, but the message went out on "the watch is done". Corrected minutes later in a second message. **Rule:** never report a CI result until its own line (`pass` or `fail`, with the run ID) has been read in this session; "the watch finished" is not "green".
- **30 Nov · #441 failed CI on a 5-second time limit (E39 again).** A new test running 100 whole engine runs took 0.75 s locally and 8.9 s on CI, against Vitest's 5-second default. CI's runner was about 12 times slower than the laptop, more than E39's "about seven". **Rule:** any new test that loops over whole engine runs gets its own limit from the start, about ten times its local time with CI's 12× in mind, and its local time is read before pushing.
- **2 Dec · w3-s10-screens: GitHub Actions lost #461's pull-request event in an outage, and later `main`'s push event on `116c23a`.** No run ever appeared for #461's head `524fbd4`, though githubstatus showed the incident over. A close and reopen (once, on the coordinator's word, no code, no push) still got no run for minutes, and the run that finally came failed at the gitleaks image pull (E45, infra). `main`'s run on `116c23a` started much later and passed. **Rule:** when no run appears, check githubstatus and tell the coordinator; never push to start one (E48). One close and reopen is the most, and only on the coordinator's word. A PR whose run never comes can be covered by a later PR's run on the same code, if the coordinator pins the merge to that tested head.
- **2 Dec · w3-s10-screens: `pnpm install` for chunk G crashed out of memory twice and still reported exit 0.** It crashed before resolving a single package, with about 870 MB free to commit. The command ended `| tail`, so the pipe's exit code (0) hid the crash; only a missing `node_modules` showed it. Two dev servers (E's on 3000, F's on 3002, 2 GB heap each) were part of the load. With Arnav's "Stop F's server on 3002 (Recommended)", only that server was stopped (its PID's command line read first, then `taskkill /T` on that tree), and the install passed with about 2.4 GB free. **Rule:** run an install with its output in a log file and read `$?` (or `${PIPESTATUS[0]}`), never through a bare pipe. Read free commit memory before starting a third worktree's install. Stop only this session's own servers, and only with Arnav's yes.
- **2 Dec · w3-s10-screens: `TaskStop` on a background `next dev` left its Next child still listening (F's server on 3002).** **Rule:** after stopping a dev server, check the port. If it is still held, read the PID's command line to make sure it is this session's own server (its worktree folder), then end that process tree only.
- **2 Dec · w3-s10-screens: chunk G's first draft of the end-to-end test relied only on `test.skip(!process.env.CI)` to keep it off the cloud.** On Arnav's machine "local" is the cloud project, so anyone running it with `CI=1` would have made logins and companies and saved for good in `ozwccwjbsytxbxsdtzmx`. The coordinator caught it before the PR; the setup now refuses any address but `127.0.0.1`, `localhost` and `[::1]` before any write, with its own test. **Rule:** a test that writes to a database checks the database address itself, first, and refuses the cloud project, whatever skip it also has; its check gets its own test that runs everywhere.
- **3 Dec · w4-s10-lab-a11y: a fresh `next dev` looped on reloads twice when the browser pane opened a page the server hadn't built yet.** The server logged "✓ Compiled in 0ms" after every load and the page reloaded each time, endlessly. Each time a clean restart, then loading the pages once with `curl` before opening them in the pane, gave a quiet server (no "Compiled" lines). E24's setting (`browserToTerminal: false`) was in place; Next still wrote the browser's messages to `.next/dev/logs`. **Rule:** after starting a dev server, load the pages to be shown once with `curl`, then open them in the browser pane, and count the "Compiled" lines for a few seconds before judging anything. If they climb, close the page, restart cleanly and warm the pages first.
- **2 Dec · w3-s10-screens: Playwright can't `fill` an `<input type="range">`.** The test sets the value through the input's own setter and sends an `input` event, which is what React listens to. **Rule:** for sliders, use that pattern, then read the value back (`toHaveValue`).
