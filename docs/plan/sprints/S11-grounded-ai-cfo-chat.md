> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S11-grounded-ai-cfo-chat.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S11 · Grounded AI CFO chat

[Master plan](../README.md) · [All sprints](README.md) · previous: [S10](S10-scenarios-and-financial-memory.md) · next: [S12](S12-memory-that-compounds-the-hero.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Nova answers money questions, but only from saved numbers. It shows its sources and how fresh the data is, and says plainly what it doesn't know. A number checker blocks any made-up number.

## Where it stands (30 Nov 2026)

**Wave 1 (the brain only, no screens, no tables) is merged:** [#429](https://github.com/ARNAV2684/StratiqAI/pull/429), `bbf077b`, 30 Nov, `main`'s CI green. It brought S11.1–S11.3 over from `parked/s11-ai-cfo` (now a kept backup; draft #380 closed) and added the Wave 1 blocks. The release bar is accepted. The rest of S11 comes in Waves 2–5 (see the walk below), each on Arnav's go; a live paid run of the question bank needs his yes first. Arnav, 30 Nov: S11 counts as done without `get_action_items`, which says "not available yet" until S13 comes back.

**Wave 2, chunk B (30 Nov 2026, stream `w2-s11`):** S11.8.1 the fuller answer, S11.8.2 "how sure", S11.8.6 the eval adds, and the change from the month before read from the engine's insights. **Merged** as [#438](https://github.com/ARNAV2684/StratiqAI/pull/438) (`f029542`, 30 Nov), on Arnav's "Yes, merge it". Next, each on its own go: S11.6.3 the eval in CI (CI token), S11.5 conversations and limits (database token, after S10's tables).

Before 30 Nov: S11.1–S11.3 (tools, answer pipeline, number checker) fixed and parked on `parked/s11-ai-cfo`, on top of the engine core.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S8](S08-engine-v1-one-set-of-numbers.md) |
| **Needs from outside** | An Anthropic API key. |
| **Sprints that need this one** | [S12](S12-memory-that-compounds-the-hero.md), [S14](S14-hardening-and-trust.md) |
| **Note** | Needs S10 for scenario questions, S9 for "ask about this" links, and S2 for Nova's chat screens. |

## Background (from Phase 5 · The AI CFO, our hero (S11, S12))

**The AI CFO is called Nova (Arnav, 20 Nov 2026, L17).** Its screens (the companion, the console, the command bar, the Memory page) come from Arnav's Nova frontend, ported in S2. In the YC demo, Nova's answers were canned (`src/nova/brain.ts`); S11 replaces them with grounded answers.

The website promises "financial memory that compounds" and "the same question gets a smarter answer over time". These two sprints deliver that promise without ever letting the AI make up a number.

**Three rules for the AI CFO:**
1. **Numbers only from saved runs.** The AI gathers facts with tools; it never does sums itself. A checker blocks any number that isn't in the facts.
2. **Memory adds context, never numbers.** What it remembers (decisions, plans, reasons) shapes the answer; the figures still come from the run.
3. **It says what it doesn't know.** Missing data, stale data, short history or a lower-confidence forecast are stated plainly.

## The plan: goal, demo, chunks and blocks

**Goal:** the AI CFO answers money questions using only saved numbers. It cites the run and the source rows, shows the data's age, and says what it doesn't know.

**Done when (demo):**
1. "How long is my runway?" gives the projected runway with current runway beside it, the confidence label, "data as of", and source chips that open the rows.
2. "What's our MRR in Stripe?" explains any gap with Stripe's own figure.
3. A question we can't answer (for example, data from a source that isn't connected) gets "I don't have that yet" and what would fix it.
4. A question about the Custom scenario is labelled as Custom.
5. The evaluation suite (50+ questions) passes the agreed bar, and every shown answer has passed the number checker.

**Sections:** §6. **Depends on:** S8 (runs and the API); S10 for scenario questions; S9 for "ask about this" links.

### S11.1 · Facts the AI may use (tools)

| ID | Block | Done when |
|---|---|---|
| S11.1.1 | `BE` Read-only tools: `get_metric` (metric, period, scenario), `get_series`, `get_drivers`, `get_source_rows` (paged), `get_scenarios`, `get_assumptions`, `get_decisions`, `get_sync_status`, `get_action_items` | Each returns run-stamped facts |
| S11.1.2 | `SEC` Every tool call is scoped to the signed-in company; the AI can't name another company | RLS + tool tests |
| S11.1.3 | `BE` "What's missing" facts: unconnected sources, stale sync, short history, capped growth, non-USD left out | Returned with every fact pack |
| S11.1.4 | `DOC` Tool catalogue with examples | `docs/ai/tools.md` |

### S11.2 · Answer pipeline

| ID | Block | Done when |
|---|---|---|
| S11.2.1 | `DEC` Models (DEC-10): Claude Sonnet 5.5 for answers; Haiku 5.5 for routing and summaries | ADR |
| S11.2.2 | `BE` System prompt: Nova's persona (DEC-15; name decided, L17), plain English first and the technical term second, the maths only on request, cite every number, never give advice beyond the data without saying so | Prompt versioned in the repo |
| S11.2.3 | `BE` Tool-use loop with streaming replies; time and cost limits per question | Streams in the app |
| S11.2.4 | `BE` Answer format: the answer, then sources (run ID, rows), "data as of", what's missing, confidence | Rendered by the chat UI |
| S11.2.5 | `BE` Custom-scenario answers are labelled "Custom scenario" and never answer questions about current numbers | Test |

### S11.3 · Number checker

| ID | Block | Done when |
|---|---|---|
| S11.3.1 | `BE` Pull every number out of a drafted answer (money, percentages, months, dates, counts) | Unit tests on tricky formats |
| S11.3.2 | `BE` Each number must match a fact from this conversation's tool results (agreed rounding rules), or be a number the founder typed | Unit tests |
| S11.3.3 | `BE` On failure: one rewrite with the failing numbers named; on a second failure: "I don't have that yet" plus what's missing | Tests for both paths |
| S11.3.4 | `BE` Log every checker failure (question, draft, numbers) for review | Visible in admin |

### S11.4 · Chat screens

| ID | Block | Done when |
|---|---|---|
| S11.4.1 | `FE` Nova's console and companion (ported in S2) connected to the answer pipeline: the command bar (⌘K), a full page and a panel on every page | Matches what Arnav directed in S2 |
| S11.4.2 | `FE` Source chips that open the drill-down drawer at the exact rows | Works |
| S11.4.3 | `FE` "Ask about this" from any metric pre-fills the question with that metric and run | Works from every card |
| S11.4.4 | `FE` Suggested questions based on the latest run (e.g. "Why did burn go up?") | Shown on an empty chat |
| S11.4.5 | `FE` Thumbs up/down with an optional note; "copy answer" | Feedback saved |

### S11.5 · Conversations and limits

| ID | Block | Done when |
|---|---|---|
| S11.5.1 | `DB` `conversations` and `messages` (per company and user; tool calls and run IDs stored with each answer) | Migration + types |
| S11.5.2 | `BE` Rate limits and a monthly AI budget per company; cost tracking per answer | Limits enforced |
| S11.5.3 | `BE` Retention rule and "delete this conversation" | Works and is logged |

### S11.6 · Evaluation

| ID | Block | Done when |
|---|---|---|
| S11.6.1 | `TEST` Question bank of 50+ founder questions with expected numbers from the answer key (runway, burns, MRR, drivers, "why did X change", scenario, missing data) | In `packages/ai/eval/` |
| S11.6.2 | `TEST` Scoring: correct numbers, sources present, checker pass rate, plain-English tone, honest "don't know" | A report per run |
| S11.6.3 | `TEST` Eval runs on every PR that touches prompts, tools or the checker | CI job |
| S11.6.4 | `DOC` Eval results and the bar for release | `docs/ai/eval.md` |

### S11.7 · Safety

| ID | Block | Done when |
|---|---|---|
| S11.7.1 | `SEC` Data is data: text from vendor names, memos and descriptions is quoted, never followed as instructions | Injection tests pass |
| S11.7.2 | `SEC` No personal or secret data in prompts beyond what the answer needs; no tokens or keys ever | Review + test |
| S11.7.3 | `BE` Out-of-scope requests (tax filing, legal advice, moving money) get a clear, friendly refusal and a pointer | Tests |

### S11.8 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). The look comes from S2.6.10–S2.6.13. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S11.8.1 | `BE` The answer format gains (extends S11.2.4): the steps taken; metric tiles as structured data; "What you could do", each suggestion with its figure from the facts; one offered read-only next step; the evidence count ("Checked against 1,284 QuickBooks rows and 212 Stripe invoices", from S8.8.2) (Nume 04, Puzzle 02, cfo.ai 02) | Rendered by the S2.6.10 answer card |
| S11.8.2 | `BE` "How sure": High, Medium or Low with the reason (history length, capped growth, data age), taken from the facts. Never a made-up percentage | A test per label |
| S11.8.3 | `BE` Clarifying question: when a what-if is ambiguous, Nova asks one multiple-choice question before answering (Fuelfinance 02) | Eval questions cover it |
| S11.8.4 | `BE` "Do" requests (cancel a subscription, pay a bill, send an email): Nova says it can't change anything and offers a draft the founder sends, or "Send to my accountant" (Puzzle's ask/do split); extends S11.7.3 | Tests |
| S11.8.5 | `FE` Wire the S2.6 pieces: the answer card, the clarifying question, the empty state with named skills and suggested questions from the latest run (extends S11.4.4), the "as of" header | Works on the practice company |
| S11.8.6 | `TEST` The eval adds: evidence counts match, the clarifying question fires when it should and only then, "how sure" matches the facts | In the eval report |
| S11.8.7 | `TEST` "Can I afford two engineers?" uses the hire what-if (L19), is labelled Custom, and gives the new cash-zero month | Eval question passes |

## The walk: briefing, Arnav's words, what was done

### S11 · Wave 1 (the brain) — briefing (30 Nov 2026)

#### In one line
Nova learns to answer money questions from saved numbers only, with a number checker that blocks anything made up, tested on 50+ founder questions. No screens yet.

#### What this stream does (simple words)
- **Brings over the AI work built in November** (parked since stabilization) onto today's `main`, without its old engine copy: S8 owns the engine and the newer one is already on `main`.
- **Connects Nova's tools to the real saved-run reader** (the engine's read API). Tools whose data doesn't exist yet (scenarios, assumptions and decisions from S10; action items from S13) answer an honest "not available yet".
- **The answer pipeline:** Nova's prompt, the model choice (already decided: Sonnet 5.5 for answers, Haiku 5.5 for background work, ADR-0024), streaming, limits on time and cost per question, the answer's shape, and the "Custom scenario" label.
- **The number checker:** every number in a draft answer must match a fact Nova read, or a number the founder typed. One rewrite, then "I don't have that yet".
- **Safety:** text in the books (vendor names, memos) is data, never instructions; no secrets in prompts; friendly refusals for tax, legal and moving money; "do" requests (pay a bill, cancel a subscription) become a draft the founder sends.
- **The clarifying question:** when a what-if is unclear, Nova asks one multiple-choice question first.
- **The question bank:** 50+ founder questions with expected numbers from the answer key, a score per run, and the bar for release.

#### Chunks (every Wave 1 block placed, E31)

| Chunk | Blocks | What it delivers |
|---|---|---|
| A · Bring it over | (the copy) | `packages/ai`, `scripts/ai`, `docs/ai` and ADR-0090/0091 from the parked branch, on today's `main`, green |
| B · Tools on the real reader | S11.1.1, S11.1.2, S11.1.3, S11.1.4 | The tools read through `@stratiq/db/engine-runs` (import only), scoped to one company; "what's missing" with every fact pack; the tool catalogue page |
| C · The answer pipeline | S11.2.1, S11.2.2, S11.2.3, S11.2.4, S11.2.5 | Models (ADR-0024, already Arnav's), Nova's prompt, streaming with limits, the answer format, Custom labels |
| D · Checker and safety | S11.3.1, S11.3.2, S11.3.3, S11.7.1, S11.7.2, S11.7.3, S11.8.3, S11.8.4 | The number checker and its two failure paths; injection, secrets and refusal tests; the clarifying question; "do" requests as drafts |
| E · The question bank | S11.6.1, S11.6.2, S11.6.4 | 50+ questions with expected numbers from the answer key, the scoring report, `docs/ai/eval.md` with the release bar |

**Not in Wave 1:** S11.3.4 (checker failures in admin) → Wave 3; S11.4.x and S11.8.5 (screens) → Wave 3; S11.5.x (conversation tables, budget) and S11.6.3 (eval in CI), S11.8.1, S11.8.2, S11.8.6 → Wave 2; the scenario tools and S11.8.7 → Wave 4; `get_action_items` → Wave 5.

#### What Arnav needs to decide or provide
- Nothing to build. The API key is present; tests never use it (recorded or scripted replies only).
- At the end: the click on Merge.

### Arnav's words

- **30 Nov 2026** (ticking S11 among the four streams): "Start all, but don't merge until I say so."
- **30 Nov 2026** (in this session, covering the whole Wave 1 stream, chunks A–E): "Go as per brief just wait before merging but complete all the steps which are there before merging. I complete all the steps of each and everything. I just have to click Merge, and everything pushes to GitHub."
- **30 Nov 2026** (on money spent on the model): "In this, keep in mind, for the model, what API you are using. Before anything is going to be charged, like any API is going to call and it is going to charge me, before charging anything, tell me why, how, and what the purpose of you is so you are going to charge." So: every test and the question bank run on the scripted stand-in or fake replies (no charge). No live model call is made without asking Arnav first: why, how, the purpose and the rough cost.
- **30 Nov 2026** (after the session restarted mid-chunk A): "go", carrying on with the same go.
- **30 Nov 2026** (in this session, when CI was green on `1bf3d1e`): "Yes, I'll merge it." `main` moved after that (#432, #428), so the yes is asked again once CI is green on the new `main`.
- **30 Nov 2026** (to the Wave 1 main session, relayed): he is focusing on S9, S10 and S11 for now, and chose "Done without it (Recommended)": S11 counts as done with `get_action_items` still saying "not available yet", to be wired when S13 comes back.
- **30 Nov 2026** (in this session, after CI was green on the new `main`): "you merge". #429 merged as `bbf077b`; `main`'s CI green (run 46390890158).
- **30 Nov 2026** (to the S9–S11 coordinator, relayed, multiple choice), on the release bar: "The proposed bar (Recommended)". The bar is accepted: 100% on numbers, sources, plain English and honesty; at least 95% on first-time checker passes, the right kind of answer, and questions passing every check.
- **30 Nov 2026** (to the S9–S11 coordinator, relayed, multiple choice), on the old parked copy: "Close it, keep a backup (Recommended)". Draft #380 closed with a note; branch `parked/s11-ai-cfo` kept (`07749c9`).
- **30 Nov 2026** (the go for Wave 2, to the S9–S11 coordinator, relayed): "then start the three parallel workstreams, which are the S9 workstream, S10 workstream, and S11 workstream. I don't know why you haven't started it, but check and start it also." For S11 it covers S11.8.1 (the fuller answer), S11.8.2 ("how sure") and S11.8.6 (their eval checks), on S8.8's facts. S11.6.3 waits for the CI turn; S11.5 waits for the database turn after S10's tables.

### Done after "go"

All in one pull request, [#429](https://github.com/ARNAV2684/StratiqAI/pull/429), branch `s11-a-brain` (worktree `stratiqai-v1-s11`, cut from `main` at `c06d27f` once its CI run 46307444880 was green), one commit per block. Seams tested: the tools over the real read API, the whole answer pipeline, the number checker, the scope rules, and the question bank's report.

- **Chunk A · brought over.** `packages/ai`, `scripts/ai` and `docs/ai` copied from `parked/s11-ai-cfo` (no rebase; its engine files and its `docs/engine` change left behind; ADR-0090 and ADR-0091 on `main` already matched). The lockfile gains `packages/ai` and the Anthropic SDK (lockfile token). One fix: the answer key names customers and accounts by ID since 29 Nov, so the practice fixture now reads them that way (65 tests had broken).
- **Chunk B · tools on the real reader (S11.1.1–S11.1.4).** `engineRunReader` reads the engine's read API (`@stratiq/db/engine-runs`, import only): saved numbers become facts with the same value and unit; withheld numbers come with a plain reason ("Cash does not run out within the 24-month forecast in the Best scenario"), never a zero. The records behind a number open a page at a time. Breakdowns: Gross Burn by account, MRR by customer, the parts of the Stripe MRR gap. Scenarios side by side, assumptions, decisions (S10), action items (S13), the sync time (Wave 3 wiring) and the change from last month (S8.8) answer "not available yet". Company scope tested: the database is only ever asked about the signed-in company. A new import wall stops the AI importing the engine's maths, the connectors, billing or other database code. The tool catalogue (`docs/ai/tools.md`) has practice-company examples.
- **Chunk C · the answer pipeline (S11.2.1–S11.2.5).** Models: ADR-0024 (Arnav's, 19 Nov: Sonnet 5.5 for answers, Haiku 5.5 for background), prices checked 30 Nov. Nova's prompt `system.v2` (Nova by name, "not available yet", the clarifying question, drafts, no secrets). Streaming with step, time and cost limits (parked, kept); the prompt and tools are now cached on every model step. The answer format gains the clarifying question and the drafts; Custom labels kept and tested.
- **Chunk D · checker and safety (S11.3.1–S11.3.3, S11.7.1–S11.7.3, S11.8.3, S11.8.4).** The number checker (parked, tested) blocks a planted record's made-up runway; text from the books is quoted data; keys, tokens, card and bank numbers are removed before anything reaches a model; friendly refusals; "do" requests (pay, cancel, delete, send) get a draft and a note for the accountant; a what-if missing its size gets one multiple-choice question with number-free options. `docs/ai/safety.md`.
- **Chunk E · the question bank (S11.6.1, S11.6.2, S11.6.4).** 64 questions in 13 kinds on the practice company as the engine saved it; every expected number is an answer-key literal checked against the key. Six checks per answer and a report (`pnpm ai:eval`). The stand-in passes 64 of 64 and meets the proposed release bar. `docs/ai/eval.md`.
- **No paid model call was made.** The ask script calls Claude only with `--live` and a key.
- **CI and `main`:** green on the first push (run 46313585552). `main` then moved to `1bf3d1e` (#430, S8 chunk F, green), merged in by a merge commit (the PROGRESS table was the only conflict) with one follow-up commit (the read API's new `runSourceIds`). Its run 46316911839 failed only at starting CI's throwaway database ("Data limit exceeded" from the image registry); S9's run of the same minute passed that step and nothing here touches migrations or CI, so the failed job was re-run once (E28) and passed. The PR's copy of this page was brought level with the source (`f1f2dd8`, green first time, run 46365032733). `main` then moved to `d70fbe1` (#432 S8 close, #428 S13 chunk A), merged in by a merge commit; CHANGELOG and the PROGRESS table were the only conflicts (both entries and both rows kept).

### Left open

- **The release bar is accepted** (Arnav, 30 Nov: "The proposed bar (Recommended)"). The code and `docs/ai/eval.md` still call it "proposed"; the wording changes in the next S11 chunk.
- **A live run of the question bank on Claude** (about $1 to $3) is not done: it needs Arnav's yes first.
- **Later waves:** S11.5 tables and budget, S11.6.3 the eval in CI, S11.8.1, S11.8.2, S11.8.6 (Wave 2); S11.4 screens, S11.8.5, S11.3.4 the checker log in admin (Wave 3); the scenario tools and S11.8.7 (Wave 4).
- **`get_action_items` is not part of S11's "done"** (Arnav, 30 Nov: "Done without it (Recommended)"). It keeps saying "not available yet" and is wired when S13 comes back.
- **Draft PR #380 is closed and `parked/s11-ai-cfo` is kept as a backup** (`07749c9`; Arnav, 30 Nov: "Close it, keep a backup (Recommended)").

### S11 · Wave 2, chunk B (fuller answers and "how sure") — briefing (30 Nov 2026)

Stream `w2-s11`, worktree `stratiqai-v1-s11b`, branch `s11-b-fuller-answers`, cut from `main` once its CI is green.

#### In one line
Every answer from Nova carries more than its sentence: the steps it took, number tiles, "What you could do" with a figure each, one read-only next step, the evidence count, and "how sure" with the reason. All from saved facts. No screens yet.

#### What this chunk delivers
- **S11.8.1, the fuller answer** (extends S11.2.4): the steps taken (from the tool calls, fixed rules); metric tiles as structured data (each a cited fact: label, value as said, period, scenario, fact id, rows to open); "What you could do", each suggestion written by fixed rules around a figure from the facts; one offered read-only next step (a follow-up question, e.g. "Show me the records behind this"); the evidence count of the rows behind the answer's headline number, from the read API's `evidenceCounts` (S8.8.2).
- **S11.8.2, "how sure"**: High, Medium or Low with the reason, from the facts, never a percentage.
- **The change from the month before**, now read from the engine's insight facts (S8.8.4): Gross Burn (spending) and MRR (revenue) with their top movers. Other metrics' changes are not saved by the engine and keep saying "not available yet".
- **S11.8.6, the eval adds**: evidence counts match the read API; the clarifying question fires when it should and only then; "how sure" matches the facts.
- **The release bar** recorded as Arnav's (the "proposed" wording goes).
- No paid model call: every test runs on the scripted stand-in.

#### Arnav's words (30 Nov 2026, multiple choice, in this session)
- Test seams: **"Whole trip + small (Recommended)"**: real questions on the practice company through the real read API and the whole answer pipeline, plus small tests for the "how sure" rule.
- Who writes "What you could do": **"Fixed rules (Recommended)"**.
- The evidence line counts: **"Behind the main number (Recommended)"**: the rows behind the answer's headline number.
- The "how sure" rule: **"Use this rule (Recommended)"**. High: past numbers, 6+ months of history, data under 2 days old. Medium: a forecast's first year, the month still under way, or growth capped. Low: under 6 months of history, data over 2 days old, or a forecast's second year.
- The bar for the three new eval checks (asked after CI was green on #438): **"100%, like numbers (Recommended)"**. Evidence, clarify and "how sure" now block a release below 100%.
- On #438 (CI green on `5597652`): **"Yes, merge it"**, then **"run these command by yourself and give me report"**. The session ran all seven "Test it yourself" steps on `5597652` and every result matched the list (66 of 66, release bar met; runway Low with 403 QuickBooks rows; gross burn down $2,318.88 with Cedar & Pine Legal and the Northgate suggestion; MRR $17,200 Medium; net cash burn's change "not available yet"; the tax question refused with no tiles). Merge passed to the coordinator.

#### Done (chunk B, built test-first, three commits on `s11-b-fuller-answers`)
- **S11.8.2 · "how sure"** (`packages/ai/src/pipeline/sure.ts`): Arnav's rule, ten small tests (one or more per label). An answer takes the least sure of its numbers; reasons are fixed sentences, never a percentage. Data age: from the last sync when the app passes it, else from the end of the "data as of" day; over 48 hours is old. On the practice company: runway is **Low** (cash runs out in November 2027, month 13 of the forecast, its second year), MRR so far this month **Medium**, October's burn **High**.
- **S11.8.1 · the fuller answer** (`packages/ai/src/pipeline/fuller.ts`): steps taken; up to four tiles (value as said, when, scenario, rows to open, the saved change riding on its tile); "What you could do", at most two, by fixed rules (the biggest rising cost, the biggest drop in MRR, the Base cash-out month against the Worst case, spending that rose with nothing yet saying why); one read-only next step (the worst case after a Base figure, or the records behind a past figure); the evidence line from the read API's `evidenceCounts` for the headline number ("Checked against 403 QuickBooks rows." for runway). Every text part passes the number checker or is left out.
- **The change from the month before**: read from the engine's saved insights (S8.8.4). Gross Burn: October 2026 down $2,318.88 (2.5%), movers by vendor (Cedar & Pine Legal down $3,500, Northgate Contracting up $977…). MRR: November so far down $3,600 (17.3%) against October, movers by customer. `get_drivers` gains `include_change`. Every other metric still says "not available yet": the engine saves no other change.
- **S11.8.6 · the eval adds** three checks (evidence, clarify, sure), each tested to catch a doctored answer. The bank is 66 questions; **66 of 66 pass** on the stand-in, all nine checks at 100%.
- **The release bar** recorded as Arnav's in `bar.ts` and `docs/ai/eval.md`, the three new checks at 100% on his word.
- Docs: `docs/ai/pipeline.md` (the fuller answer, "how sure"), `tools.md`, `wiring.md`, `engine-contract.md`, `eval.md`. The ask script now reads the practice company through the real read API and prints every new part.
- No paid model call was made.
- **Reviewed on two axes** (standards, spec), fixes in `98ef39b`: steps say the plain-English name first; "how sure" reasons hold no numbers; the next step also covers a worst-case-only answer and an answer whose records are open; the three new checks were made report-only until Arnav set their bar (E04); he then chose 100% ("100%, like numbers (Recommended)") and they are enforced.
- **PR [#438](https://github.com/ARNAV2684/StratiqAI/pull/438)**, branch `s11-b-fuller-answers`, with `main` at `034bef3` merged in by a merge commit. Full checks green locally before pushing (format, lint, typecheck, every package's tests, the scripts' tests). Arnav: "Yes, merge it"; the session ran the list on his ask, every step matched. `main` (`939882c`) merged in by a merge commit, CHANGELOG and PROGRESS lines added, CI green on `60394e8`; the coordinator merged it as `f029542`. `main`'s first run after the merge (46410078365) failed in 3 seconds before any step ran (no log): passed to the coordinator for one re-run (E45).

#### Left open (chunk B)
- **REMINDER for Arnav: a real-Claude run of the question bank on Nova PRs.** Arnav, 30 Nov 2026, on S11.6.3: "Currently, use free Standin only. For Standin plus Real Claude, I will ask the consumer about the money and cost for the test, and I will let you know. Mark it as a note somewhere so that you remind me again afterwards, and I will tell you." So S11.6.3 runs the free stand-in only; remind him at the next S11 briefing (and before S11 closes) to give his answer on the real-Claude run (about $1–3 a run).
- **Data age without a sync time** is measured from the end of the "data as of" day: the run's data cut-off, not when it was refreshed. Once the app passes the connections' sync times (Wave 3), the real sync time is used.
- **A forecast answer's evidence line counts QuickBooks rows** ("Checked against 403 QuickBooks rows." for runway): true, since the forecast is built from them, but it reads like a check of the books. Worth Arnav's eye when the answer card is wired (Wave 3). **Settled in chunk H (2 Dec 2026):** forecast answers now say "Built from 403 QuickBooks rows."; past numbers keep "Checked against …".
- **"What you could do" appears only where a rule fits** (cost movers, MRR drops, the Base cash-out month, spending up). Cash, a single month's burn and MRR answers have none; more rules are a later choice.
- **The eval's evidence check** compares Nova's counts with the read API's for the answer's own headline number; which number is the headline is tested in the pipeline tests, not by the eval.

### S11 · Wave 2, S11.6.3 (the question bank on every Nova PR) — briefing (30 Nov 2026)

- **What it is:** a named GitHub step that runs the 66 questions on the free stand-in whenever a PR changes Nova (its prompt, tools, checker or the bank itself) and shows the score report on the PR; below the bar, the PR goes red. Today the bank already runs inside the ordinary unit tests on every PR; this adds the named step and the visible report.
- **Cost:** none on the stand-in. A real-Claude run (about $1–3 a run) is not part of it.
- **Touches:** `.github/workflows` only (the CI token, from the coordinator), plus `docs/ai/eval.md`.

#### Arnav's words (30 Nov 2026, multiple choice)
- Which run on Nova PRs: "Currently, use free Standin only. For Standin plus Real Claude, I will ask the consumer about the money and cost for the test, and I will let you know. Mark it as a note somewhere so that you remind me again afterwards, and I will tell you." (The reminder is under "Left open (chunk B)" above.)
- The go, asked on its own: **"Yes, start it now"**.

#### Done (S11.6.3, branch `s11-c-eval-in-ci`, worktree `stratiqai-v1-s11c`, cut from `main` at `f029542` once its CI was green)
- A step **"Nova's question bank (stand-in only)"** in CI's required `checks` job, after the unit tests: on every push to `main`, and on a pull request whose change can move an answer (`scripts/ai/touches-nova.mjs`, six tests): Nova's code and scripts, the engine, the read API, the practice company, the answer key, the lockfile, the root `package.json` and the CI file itself. The free stand-in only, no key and no network. The report goes to the job summary; a bar not met fails the job. The workflow stays `contents: read` and the job keeps its name (the coordinator's three guards). CI token from the coordinator for this one PR.
- Reviewed: one real catch fixed (if the path check failed, the step would have skipped the bank without a word; it now fails the job). Full local checks green before pushing.
- PR [#442](https://github.com/ARNAV2684/StratiqAI/pull/442): CI green on its first run (46413989595); the new step ran there, 66 of 66, release bar met. The session ran the test list and every step matched. `main` (`15be2f2`, after S10's #441) merged in by a merge commit, CHANGELOG and PROGRESS lines added. Head `2c11964`, CI green (46420207351), the new step 66 of 66.
- **Arnav's merge yes (30 Nov 2026, multiple choice): "Yes, merge it".** Passed to the coordinator, who merged it: **merged** into `main` as `acfa53d` (30 Nov). The `docs/plan/` copy gets "merged acfa53d" with the next S11 PR (coordinator's call).

### S11 · Wave 2, S11.5 (conversations and limits) — briefing (30 Nov 2026)

- **What it is:** save each chat and its answers (with the facts and saved run behind them); a per-person rate limit and a monthly AI budget per company, with the cost of each answer recorded; a retention rule and "delete this conversation", logged.
- **Order:** the logic and its tests first, on no database; the tables (S11.5.1) wait for the database token after S10's chunk D (coordinator's order B → D → S11.5).
- **Arnav's go:** "go for all" (30 Nov), for every S11 block left. Waves 3 and 4 (screens, checker log, scenario tools) stay with the coordinator to open.

#### Arnav's words (30 Nov 2026, multiple choice)
- Monthly AI budget per company: **"$20 a month (Recommended)"**.
- Per-person rate limit: **"20 a minute, 200 a day (Recommended)"**.
- Keeping chats: **"12 months (Recommended)"** (anyone can delete one sooner).

#### Done so far (S11.5.2–S11.5.3 rules, branch `s11-d-limits`, worktree `stratiqai-v1-s11d`, cut from `main` at `8926dd9`)
- `packages/ai/src/limits/limits.ts` (16 tests): `decideAsk` checks the company's month first ($20; refused once one more question at its $0.15 cap could pass it, until the 1st of next month, UTC), then the person's rolling minute (20) and day (200), each refusal in plain English with how long to wait; `budgetMonth`; `retentionCutoff` and `isPastRetention` (12 months after the last message; an unreadable date is kept).
- Docs: `docs/ai/wiring.md` section 4 (what the route passes in, `429` with `Retry-After`), the AI README, CHANGELOG, PROGRESS.
- Left for S11.5.1 (database turn, after S10's chunk D): the `conversations` and `messages` tables, where the ask times and spend are read from, the nightly delete, and "delete this conversation" with its audit line.
- PR [#444](https://github.com/ARNAV2684/StratiqAI/pull/444), head `1eb9842`: CI green on its first run (46444914697); the question bank step ran, 66 of 66, release bar met. Full local checks green before pushing.
- **Arnav's merge yes (30 Nov 2026, multiple choice): "Yes, merge it".** Passed to the coordinator, who merged it: **merged** into `main` as `a7aae71` (30 Nov).
- **For S11.5.1 (coordinator, 30 Nov):** the folders are agreed (a new `packages/db/src/conversations` module and its export line, new migration and pgTAP files only, `docs/data/dictionary.md` rows, `packages/ai`, `docs/ai`). The 12-month delete is written as a function callable on demand; putting it on a nightly schedule waits for S13 (`packages/jobs` and anything scheduled are S13's). The database token comes after S10's chunk D merges.
- **Database token handed over (coordinator, 30 Nov):** S10's chunk D merged as `6872747` (cloud stamp `20261130154613`). Branch `s11-e-conversations`, worktree `stratiqai-v1-s11e`, cut from `6872747`. No cloud apply until S10's rename PR merges, and then only on Arnav's own yes.

#### S11.5.1 briefing and Arnav's words (30 Nov 2026, multiple choice)
- Briefed: a table for chats and one for every question and answer (with the facts, run and cost behind each answer); "delete this conversation", logged; the 12-month clean-up callable on demand (its nightly schedule is S13's).
- Who can read a person's chats: **"The person + owner/admins"**.
- When someone deletes a chat: **"Hidden, kept 30 days"** (it can be brought back for 30 days, then it is deleted).
- StratiqAI staff: **"Only with break-glass (Recommended)"**.
- Following from these (the session's calls, open to Arnav): only the person can hide or bring back their own chat; a hidden chat drops out of owners' and admins' view; what was asked and what it cost is kept apart from the chat, so hiding or deleting one never resets the limits or the month's spend.

#### Done (S11.5.1, branch `s11-e-conversations`, worktree `stratiqai-v1-s11e`, cut from `6872747`)
- Migration `nova_conversations` (written as `20261130171500`, stamped `20261130162519` by the cloud; the repo file renamed to match): `conversations`, `conversation_messages` (an answer with its whole shape, fact packs and run IDs), `nova_usage` (when each question was accepted and its cost; `nova_spend_since` adds a month up in the database, since a read returns at most 1,000 rows). Only the server's key writes, always naming the person (`x-sq-actor`); times are the database's own; hiding stamps the database's time; a hidden chat takes no messages; bringing back only within 30 days; `purge_nova_data()` on demand (its nightly schedule is S13's). Audit: chat started, hidden, brought back, removed; never its words; messages are not entries.
- pgTAP `0020` (46 checks) and fixture rows appended to `0011` (coordinator's OK). `@stratiq/db/conversations` (19 tests): writes, `limitInputs`, reads (`userId` for "my chats", since owners and admins can read everyone's shown chats). Database types hand-added. Docs: `docs/ai/wiring.md` §5, `docs/data/dictionary.md`, CHANGELOG, PROGRESS.
- An independent review (subagent, read-only) found no blocker; its six loose ends were fixed before pushing: the server key must always name the person; insert grants only on the columns the server chooses (no backdating a question out of the limits, no future-dated message); membership checked on messages and on hide/bring back; a question's answer must be the same person's message; the chat is locked while a message goes in; hide twice is a no-op, an unknown question is an error.
- `main` `1b4b09b` (#446) merged in by a merge commit. `ece23f1` (S10's rename, #447) landed after; it comes in with the next merge once its CI is confirmed.
- PR [#448](https://github.com/ARNAV2684/StratiqAI/pull/448). First CI run red on one database check (45 of 46, a test's expected error code after the review fix; lesson below), fixed in `7b4f213`. CI green (46458611018): all 16 database test files, 331 checks, every public table with RLS on. `ece23f1` (S10's rename, #447) merged in.
- **Arnav's merge yes (30 Nov 2026): "check if evrything right merge".** Checked: head `7b4f213` pushed and green, `main` (`ece23f1`, green) already inside, GitHub "mergeable, clean", 13 files all in the agreed folders, shared files only added to, nothing uncommitted. Passed to the coordinator, who merges.
- **Merged** into `main` as `138ab31` (30 Nov, pinned to `7b4f213`).
- **Arnav's cloud-apply yes (30 Nov 2026, multiple choice, asked on its own): "Yes, apply it"** (once `main`'s CI on `138ab31` is green).
- **Applied to the cloud** (30 Nov, after `main`'s CI on `138ab31` was green, run 46460130921): stamped `20261130162519`. Checked after: the migration list (22, ending `nova_conversations`); RLS on all three tables, one read policy each, signed-in people read only, the server's insert and update rights on exactly the agreed columns, the clean-up and spend sum the server's only, all three tables empty; security advisor nothing new (three server-only INFO notes, two auth warnings, as before); performance advisor one new INFO (the messages' link to their chat, `conversation_id, company_id`, has no exactly covering index; the `conversation_id`-first index serves it) and seven unused-index notes on the new, empty tables; the types generated from the cloud are identical to the repo's. Rename + runbook row: branch `s11-f-cloud-stamp`, PR [#449](https://github.com/ARNAV2684/StratiqAI/pull/449), head `a5cba2a`, CI green (46462133998; 331 database checks, 0020 under its new name). **Arnav's merge yes (30 Nov 2026): "you checked check it if everything right merge it".** Checked: head `a5cba2a` pushed and green, `main` `138ab31` (green) inside, GitHub "mergeable, clean", 4 files, the migration a pure rename (100% same contents), nothing uncommitted. Passed to the coordinator, who merged it: **merged** into `main` as `ed55001` (30 Nov). Database token returned to the coordinator. **S11.5 is done for Wave 2**; S11 stops here until the coordinator opens Wave 3 (screens, S11.8.5, S11.3.4) or Wave 4 (scenario tools, S11.8.7).
- Not yet: the route that uses all this (Wave 3, with the chat screens).
- Open for Arnav: the month is UTC (a California company's rolls over on the afternoon of the last day); whether others in the company can see a person's chats is a question for the tables.

### S11 · Wave 3, turn 1 (Nova's chat screens) — briefing (2 Dec 2026)

Stream `w3-s11-chat`, under the Wave 3 coordinator ("WAVE-3 main prompt"). Opened on Arnav's "Yes, start it now" in the coordinator session (2 Dec); that go opens the stream only, not any chunk. One worktree per chunk, from `stratiqai-v1-s11g` on, each cut from the newest green `main` (`03acfae` at the briefing, CI run 46747695845).

#### In one line
Nova's chat stops giving canned "demo" answers and starts giving real ones: from the saved numbers, checked, with sources that open the rows, saved as chats, inside the limits. Arnav directs every screen.

#### What is on `main` today (checked 2 Dec)
- **The screens exist, on canned answers.** The chat drawer (`nova-console.tsx`), the answer card (`answer-card.tsx`, with steps, tiles, "What you could do", the clarifying question, drafts, "how sure") and the search box whose last line is "Ask Nova: …". Every answer is written by `answers.ts` from the practice run and marked "Demo answer"; a real company gets "I can't answer questions about your numbers yet."
- **No full chat page.** `/ask` is an old placeholder ("This room arrives in S11").
- **The brain is a library with no door.** `packages/ai` has `askCfo`, the limits rules and the checker-log hook; `@stratiq/db/conversations` saves chats. Nothing in the app calls them: there is no chat route, and the app doesn't list Nova's library yet.
- **The drill-down drawer** (S9 E) opens the rows behind a saved number; an answer's sources already name saved numbers in a form that maps onto it.
- **"Ask about this"** (S9 C) writes the question into the chat and carries the run, metric and month; the chat ignores them today.
- **Nowhere to save** a thumbs up or down, or a blocked answer: the chat tables have no column for either, and the audit log never holds words by design.

#### Chunks (every block of this turn placed, E31)

| Chunk | Blocks | What the founder (or staff) gets |
|---|---|---|
| **G** · Nova answers for real | S11.4.1 | The chat route (sign-in, limits, the monthly budget, saved chats, the real sync time passed in). The drawer, Ctrl K and a full chat page all talk to it; earlier chats listed, reopened and deleted. Answers show in today's card; "Demo answer" goes, a small "practice mode" note shows when the free stand-in answered |
| **H** · The answer card and the empty chat | S11.8.5, S11.4.4 | Every part of the real answer on the card, each directed by Arnav: steps, tiles, "What you could do", the next step, the evidence line (his eye on the forecast wording), "how sure" with its reason, the clarifying question as buttons, drafts for "do" requests, the "as of" header. The empty chat: named skills and suggested questions from the latest run |
| **I** · From an answer to its rows, from a number to a question | S11.4.2, S11.4.3 | A source chip opens the drill-down drawer at exactly those rows. "Ask about this" on any metric grounds the question in that metric, month and run (finishes S9.4.2) |
| **J** · What gets saved for review | S11.4.5, S11.3.4 | Thumbs up or down with an optional note, and "copy answer"; the feedback saved. Every answer the number checker blocked (question, draft, numbers) logged and listed in the admin console. One database turn for both, if a table is needed |

**Not in this turn:** the scenario tools (`get_scenarios`, `get_assumptions`, `get_decisions`) and S11.8.7 (after these screens merge, on a separate go in the coordinator's session); `get_action_items` (Arnav, 30 Nov: "Done without it"); S10's scenario screens; a Nova usage page (#450 stays parked).

#### What it needs from outside the stream's folders (asked of the coordinator before touching anything)
- **The lockfile token, in chunk G:** the app must list Nova's library (`@stratiq/ai`) as a workspace package. That is one line in `apps/app/package.json` (a file parked #450 also edits) and one entry in the lockfile; no new outside library.
- **The database token, in chunk J,** only if Arnav chooses a new table for feedback and blocked answers (next test number `0021`). A cloud apply needs his own yes, asked on its own.
- **Small spec edits (E23):** `e2e/app-tour.spec.ts` looks for "Demo answer" and the canned runway sentence in the drawer; it is kept true to the app in the same PR, never deleted.
- **The first-look script** (`docs/design/first-look-test.md`, step 9) expects "I can't answer questions about your numbers yet" on Sample Co; chunk G changes that sentence, so the coordinator is told.
- Not needed as far as the reading shows: any edit to `packages/ai` (the checker log is a hook the route passes in; the sync time is an option the reader already takes) or to `packages/ui/src/nova/pieces.tsx` (the answer card lives in `apps/app`; `SourceChip` already takes an "open" action). If that changes, it is a file call first (E43).

#### Money
Everything is built and tested on the free scripted stand-in. No live call to Claude, a demo question in the browser included, without Arnav's own yes, asked on its own with why, how, the purpose and the rough cost.

#### What Arnav needs to decide or provide
- The chunk split above, and the go for each chunk, one at a time.
- In each chunk: the look of every screen (shown running first), and the test seams.
- **Reminder he asked for (30 Nov):** whether the question bank also runs on real Claude on Nova PRs (about $1–3 a run). The free stand-in stays until he says yes.
- Chunk H: the evidence line on a forecast answer ("Checked against 403 QuickBooks rows."): decided 2 Dec 2026, "Built from 403 QuickBooks rows." on forecasts. Chunk J: where feedback and blocked answers are kept.
- Carried from S11.5, still open: the budget month is UTC.

#### Notes
- `w1-s11-handover-for-coordinator.md` is named in the stream's reading list but is not in `C:\Users\arnav\Downloads\StratiqAI\`; this page's Wave 1 and Wave 2 sections were used instead.
- Free memory was 0.8 GB at the briefing: a worktree install waits for about 3 GB or runs with Node's heap capped (E47).

#### Arnav's words (Wave 3, in this session)

- **2 Dec 2026** (multiple choice, after the briefing), the split: **"Four pieces (Recommended)"**: G, H, I, J as in the table above, one at a time, each shown before the next.
- **2 Dec 2026** (multiple choice, the reminder from 30 Nov), the question bank on real Claude: **"One real run, later (Recommended)"**. The free stand-in stays for everyday changes; before S11 closes, the 66 questions run on real Claude once (about $1–3 in total). This is not yet the yes to spend: he is asked again, on its own, right before the run.
- **2 Dec 2026** (multiple choice, asked on its own; the question said yes starts building, on the free stand-in, with no real Claude call, nothing to the cloud database and no merge without a later yes): **"Yes, start piece G now"**. This is the go for **chunk G only** (S11.4.1).
- **2 Dec 2026** (multiple choice, chunk G's choices):
  - the full chat page: **"\"Ask Nova\" in the side menu (Recommended)"**: a page of its own in the left menu, earlier chats down one side, the chat in the middle; the drawer stays for quick questions, with a button to open the same chat on the full page;
  - earlier chats: **"Full page, plus a few in the drawer (Recommended)"**: the full page lists them all, newest first; the empty drawer shows the last three with "See all";
  - the stand-in: **"Small \"practice mode\" note (Recommended)"**: one quiet line on each stand-in answer ("Practice mode: a simpler answer, same checked numbers."), gone once real Claude answers;
  - test seams, written first: **"Who can ask, and limits (Recommended)"**, **"Whole trip on practice (Recommended)"**, **"Chats: list, reopen, delete (Recommended)"**. Not chosen as a seam: "the screen shows only checked text" (checked by eye and in the test list).
- **2 Dec 2026** (multiple choice, chunk G shown running on the practice tour, the free stand-in):
  - "Ask Nova" in the side menu: **"Second, under Command Center (Recommended)"**;
  - the notes on what Nova couldn't see, said in the answer and again in a grey box: **"Keep the grey box, both stay (Recommended)"**;
  - "Send to my accountant" on real answers: **"No button for now (Recommended)"**: nothing real can be sent yet, so no pretend button; a refused "do" request still offers its copyable note;
  - the suggested questions, two of which the stand-in can't answer: **"Swap to questions Nova answers today (Recommended)"**: "How long will our money last?", "What is our MRR?", "What drove the change in Gross Burn?"; the hire question comes back with the scenario tools.

#### Chunk G · what was done (2 Dec 2026)
- **The coordinator's grants:** the lockfile token for `@stratiq/ai` in `apps/app` (the lockfile gained only that importer entry, 3 lines); the file call for `'@stratiq/ai'` in `transpilePackages`; the file call to keep `e2e/app-tour.spec.ts` true (it now looks for "November 2027" and the practice-mode note where it looked for the canned sentence and "Demo answer"). A second file call, removing the `/ask` → `/command?ask=1` redirect so the signed-in page can open, was asked after Arnav chose the full page and granted: the line is gone; `/ask` was already guarded (`APP_PREFIXES`), and signed out `/ask?range=6m` goes to `/sign-in?next=%2Fask%3Frange%3D6m` (checked with a request); no link to `/ask` in the apps, the design system, the website or the emails changes meaning (only the archived design notes and ADR-0040 name it, as the Ask page).
- **Found while showing it:** the free stand-in answers "What changed last month?" with "I don't have that yet" while saying it can answer "what changed"; it explains a change only when the question names Gross Burn. That's in `packages/ai` (read only for this stream), so it goes to the coordinator, not fixed here.
- **Found while showing it:** opening the Command Center on the tour asked ElevenLabs for Nova's voice (S2.8.7, on by default). It's not Claude, but it spends voice credits; the voice was switched off in the preview.
- **The two reviews (standards and spec, security), and what was fixed:**
  - The cost of a question is now recorded once in every case (saved, a save that failed, a failure part-way, a closed tab), from what the model's turns actually used. Before, a failed save or a failure part-way recorded nothing.
  - One question at a time per person ("Nova is still answering your last question."), held in the server's memory; the newest 12 messages of a chat go with a new question; asking, deleting and bringing back a chat take requests from the app's own pages only, and asking must be JSON.
  - The chat's id is sent first, so a failed first answer no longer splits the chat in two; an answer cut off part-way says so instead of hanging; a chat that finishes loading late no longer replaces the one on screen; a closed tab no longer stops the saving.
  - "Send to my accountant" is left out of real answers too, per Arnav's "No button for now".
  - The practice tour sends the visit's earlier turns with a follow-up (the stand-in answers there, so nothing reaches a charged model), so a clarifying question's buttons are understood.
  - The empty chat shows only the skills Nova has today ("Runway check", "Explain this number"), and the box's placeholder became "Ask about your cash, runway, burn or revenue" (following Arnav's "Swap to questions Nova answers today"; his to change).
  - The founder's own figures in their questions and chat titles are hidden with Hide numbers; `/design/real-run/ask` no longer 404s; screen readers hear each stage once and "Nova has answered." at the end; after a delete, focus moves to Undo.
  - Left for later: two questions sent at the same instant to two servers can each pass the minute and day limits (an atomic database step needs a migration, so the coordinator's token); the route doesn't check onboarding is finished; a practice-company member gets real Claude once live is on.
- **The coordinator's file calls (2 Dec 2026):** `.env.example` gains the one `NOVA_LIVE_MODEL=` line, left empty (anything but "1" is the stand-in, with a test); S9's first-look test changes step 9 and its tick-sheet row, which chunk G made untrue.
- **Arnav, 2 Dec 2026, on where the first-look test's step 9 happens** (Nova doesn't answer on the Sample Co preview): "On the practice tour (Recommended)". The test gains a tab G, the practice tour's Command Center, for step 9 only.
- **Left open (on the board for the S11 backend turn, the scenario-tools stream):**
  1. The stand-in says it can answer "what changed" but answers "What changed last month?" with "I don't have that yet" (`packages/ai`).
  2. The minute and day limits as one atomic database step (a database function, under the database token).
  3. The route's onboarding check, and practice-company members on real Claude: both stay off while live is off.

#### Chunk G · "Test it yourself", run by Claude (2 Dec 2026)
- **Arnav, 2 Dec 2026, on the 18-step list:** **"You run it"**. Claude ran it in the app's browser pane, on the free stand-in (the live switch is set nowhere, and every answer carried the practice-mode line). Arnav signed in himself for steps 12–18; Claude never typed his password. His account is in **Sandbox Co**, a test company with no saved run yet, so steps 12–15 ran there and step 16 ran on the practice tour.
- **Results:** all 18 pass, after the fixes below. Step 15 was checked at the server (two questions at the same instant: one answered, the other "Nova is still answering your last question.", 429, retry after 5 seconds); with no saved numbers, Nova answers too fast for two tabs by hand. In a two-tab try, the slot went to the second tab, because each question first reads its limits from the cloud database (1–3 seconds). That's the cap working, so it is not changed.
- **Found and fixed while running it:**
  - a figure in an answer opened its rows *under* the chat drawer, and Escape closed both: the rows now open on top, and Escape closes only them;
  - a long figure in a tile ("November 2027") ran into the next tile: it may now wrap;
  - deleting a chat waited about 3 seconds on the cloud database with nothing on screen, and a failed delete said nothing: the chat now leaves the list and Undo shows at once, Undo puts it back at once (and waits for its delete, so the two never cross), and a refusal puts the list back with a short note ("The chat couldn’t be deleted. Please try again." / "Undo didn’t go through, so the chat stays deleted."; Claude's words, Arnav's to change).
- **Arnav, 2 Dec 2026 (multiple choice), on what Claude found:**
  - the Command Center's "Ask Nova" button sent the hiring question, which Nova can't answer yet: **"Open the chat, send nothing (Recommended)"**. Done: the button opens the drawer with its skills and suggestions;
  - Brief me's last tip says (from a recorded clip) "ask whether we can afford two more engineers": **"Leave the tip as it is (Recommended)"**. Unchanged: no new recording, no cost; it answers "I don't have that yet" until the scenario tools arrive;
  - Nova's intro (Boot) spoke its hello through ElevenLabs even with the voice muted, because the intro never read the mute: **"Fix it in this chat piece (Recommended)"**. Done: Boot and Wake apply the remembered mute first, with a test. **Spent:** one ElevenLabs line during step 10, "Good morning! Let's take a look." (32 characters), before the fix; the dev server keeps it, so repeats cost nothing;
  - before a company's first numbers, Ask Nova showed "Still reading your books" while the drawer answered and its "See all" led there: **"Open it, like Connections (Recommended)"**. Done: `/ask` joins Connections and Settings as pages open before a run, with a test.
- **For the coordinator (S10's screen):** the Decision Lab also asks the hiring question; it's not this stream's to change.

#### Chunk H · the answer card and the empty chat (S11.8.5, S11.4.4)
- **Merged before it:** chunk G as #457 (`main` `e51a6cd`, CI green). Branch `s11-h-answer-card`, cut from `e51a6cd` in worktree `stratiqai-v1-s11g`.
- **Arnav, 2 Dec 2026** (multiple choice, asked on its own, after the briefing): **"Yes, start piece H now"**. This is the go for **chunk H only**: each part of the card, and the empty chat, shown running on the practice tour (free stand-in) for his choice of look before it is built.
- **2 Dec 2026** (multiple choice, the card shown running on the practice tour: "How long will our money last?", the free stand-in):
  - the steps Nova took: **"Fold into one line (Recommended)"**: one small line, "How Nova got this · 4 steps", opens the ticked list; the answer comes first;
  - the tiles' names: **"Plain words, then the term (Recommended)"**: the plain words with a capital letter, the term on its own small grey line under them;
  - "9.79 months" in the chat against "9.8 months" on the Command Center: first **"Nova rounds like the page (Recommended)"**, then, asked again once the rule was read (runway is cut down, never rounded up; Nova's checker refuses "9.8"; see the lesson below), **"Pages say 9.79, like Nova (Recommended)"**: every page writes runway as saved, two decimals, never rounded up (the shared formatter: a file call to the coordinator first);
  - a forecast answer's evidence line: **"\"Built from 403 QuickBooks rows.\" (Recommended)"**: forecast answers say "Built from …", answers about past numbers keep "Checked against …" (Nova's library: a file call first).
- **2 Dec 2026** (multiple choice, shown running: "Can we afford to hire?" and "Pay the Northgate Contracting invoice"):
  - the follow-up question, shown twice: **"Once, large, over the buttons (Recommended)"**: the small repeat goes; screen readers still hear the question with the buttons;
  - the accountant's note, which Nova's sentence mentions but which was hidden with "Send to my accountant": **"Show the note, copy only (Recommended)"**: a second grey box, "A note for your accountant", with a Copy button and no send button;
  - "how sure": **"Beside the chip, at the top (Recommended)"**: the level and its reason read together, before the answer;
  - the "as of" date: **"Top, plus older answers' own date (Recommended)"**: the top keeps today's "Data as of …"; an answer from older numbers adds "From numbers as of …".
- **2 Dec 2026** (multiple choice, the empty chat):
  - the suggested questions (S11.4.4): **"What moved, said as a question (Recommended)"**: runway always, then the latest moves in MRR and Gross Burn, worded by which way the saved change went (on the tour: "How long will our money last?", "Why did MRR go down this month?", "Why did Gross Burn go down in October?"; all three checked on the free stand-in first);
  - the named skills: **"Each one asks its question (Recommended)"**: "Runway check" asks "How long will our money last?"; "Explain this number" writes "Explain " into the box.
- **2 Dec 2026** (multiple choice, the test seams, written first): **"Suggestions follow the numbers (Recommended)"**, **"Every part draws, all hidden (Recommended)"**, **"Older answers show their date (Recommended)"**.

#### Chunk H · what was done so far (2 Dec 2026)
- **Built in the stream's own folders, test-first** (commit `15f854f` on `s11-h-answer-card`, not pushed): every choice above except the two that need Nova's library or the shared runway formatter. The three seams were written first and failed first. App tests 358 of 358, typecheck, lint and the format check pass. It was checked running on the practice tour: no voice request, nothing spent.
- **Two layout details that follow from his choices:** with the reason beside the "how sure" chip, the practice-mode note moved to its own small line under it. The fold opens with a small arrow.
- **The coordinator's file calls (granted 2 Dec 2026, on conditions), done test-first:**
  - `packages/ai/src/pipeline/fuller.ts` `evidenceFrom` only, with its test: a forecast headline reads "Built from …", past numbers "Checked against …". `docs/ai/pipeline.md`'s `evidence` row matches. packages/ai's tests 208 of 208; the question bank on the stand-in 66 of 66, release bar met (no paid call: the script only ever uses the stand-in).
  - `packages/ui/src/nova/format.ts` `monthsX100` only: runway as saved, the way Nova says it ("9.79 months", "13 months", "12.50 months"), cut down, never rounded up (ADR-0042). `pieces.tsx` (#402's) and `packages/engine` untouched. The search first (e2e, docs/design with the first-look test, docs/ai, apps/web and every page showing runway) found no one-decimal runway text that this formatter writes; only the legacy gallery's "12.0 months", from a different formatter (`formatMonthsCount`), out of scope. No existing test broke; a new one covers it.
  - The coordinator puts a note on the board for S10's screen turn (the Decision Lab inherits the format) and for S9's demo.
- **PR #458 opened** (Arnav, 2 Dec 2026: "Yes, open the PR"). CI on `4c0503a`: run 46881102255, success. The coordinator asked for a `docs/sprints/PROGRESS.md` line before merge (commit `83b0851`, pushed only after telling them).
- **"Test it yourself", run by Claude** (Arnav, 2 Dec 2026, multiple choice: **"You run it"**), on a freshly started server from this branch, practice tour and signed in, free stand-in only, voice off (no `/api/nova/voice` request), nothing spent. All 15 steps pass:
  - 1–2: The skills show as small buttons with the three tour questions; "Explain this number" writes "Explain " into the box without sending.
  - 3–6: "Runway check": "Low confidence · It depends on …" at the top, the practice line under it; "How Nova got this · 4 steps" starts closed and opens to four ticked steps; tiles named in plain words, the term under each; "Built from 403 QuickBooks rows."
  - 7: "9.79 months" on the Command Center, the Cash Forecast and in the chat.
  - 8–9: Gross Burn ends "Checked against 16 QuickBooks rows."; MRR answers with its figure, not "I don't have that yet".
  - 10: "Who are you thinking of hiring?" once, large, with four buttons.
  - 11: "Pay the Northgate Contracting invoice": the draft and "A note for your accountant", each with Copy, no send button; Copy says "Copied. Nothing was sent."
  - 12: Hide numbers: all 12 figures on the card blurred, the "4" in "4 steps" too, no unblurred digit outside dates; turned off again.
  - 13: The full page: "Explain this number" writes into that page's box; no drawer opened.
  - 14: Signed in (Sandbox Co, no saved run): the three fixed questions show. Nothing was asked there, so no live call.
  - 15: "From numbers as of …": covered by its test (`nova-answer-card.test.tsx`), not checkable by hand until a company has two runs.
- **Merged** (Arnav, 2 Dec 2026, in the coordinator's session: "Yes, merge it then"): #458 pinned to `0e6f835`, CI run 46882594414 green, as `6c9a0c5` on `main`.
- **Found while running the list, fixed with Arnav's choice:** the local dev server printed every request's headers, the sign-in cookie included, because his Windows account had `DEBUG=*`. Arnav, 2 Dec 2026 (multiple choice): "Remove it (Recommended)". It was removed from the account and the server restarted clean; the cookie never left the machine, and no saved log holds it.

#### Chunk I · from an answer to its rows, from a number to a question (S11.4.2, S11.4.3)

- **Arnav, 2 Dec 2026** (multiple choice, asked on its own, after the briefing): **"Yes, start piece I now"**. This is the go for **chunk I only**: a source chip opens the drill-down drawer at exactly those rows, and "Ask about this" grounds the question in that metric, month and run. Each part is shown running on the practice tour (free stand-in) for his choice of look before it is built; branched from `main` `6c9a0c5`.
- **What the reading and the tour showed first (2 Dec 2026):** an answer's figures already open the rows drawer, but nothing says so; the evidence line is plain text. "Ask about this" sits on the Command Center's four cards and the Cash Forecast's cards; it writes the question in and carries the number (run, metric, month, case), which the chat drops. On the free stand-in six of the seven card questions are answered about the right number; the cash card's "What's behind our cash today?" gets "I don't have that yet". Revenue and Spending have figures that open their rows but no way to ask.
- **Arnav, 2 Dec 2026** (multiple choice, the Net Cash Burn answer shown running):
  - the source chip (S11.4.2): **"Turn that line into a chip (Recommended)"**: the evidence line becomes a chip that opens the same rows drawer as the headline figure;
  - grounding (S11.4.3): **"Answer that number, say if it changed (Recommended)"**: the number goes along with the question; if the numbers were refreshed after the page opened, the answer says it uses the newer ones (the free stand-in goes by words, so this is tested with a stand-in check, no real Claude call);
  - the cash card: **"\"What's behind our cash in the bank today?\" (Recommended)"**;
  - where else: **"In the rows drawer (Recommended)"**: every figure that opens its rows gets "Ask Nova about this" in that drawer.
- **Then, on the drawer's question** (the stand-in tried for each kind of number on the tour: right number for cash, runway, the four burns, MRR, ARR, net income, MRR moves and the lowest balance; a bigger number for Expenses, Cost of goods sold, one vendor and one customer; "I don't have that yet" for Income and single forecast months). **Arnav, 2 Dec 2026** (multiple choice): **"Show it only where Nova answers that number (Recommended)"**. The others go on a list for Nova's next backend turn.
- **2 Dec 2026** (multiple choice, the test seams, written first): **"Each question answers its own number (Recommended)"** only. The other two offered (the number goes along and a refresh is said; the chip opens the headline's rows) were not picked as seams; they get ordinary tests written with the code.

#### Chunk I · what was done so far (2 Dec 2026)

- **Built test-first in the stream's own folders** (branch `s11-i-rows-and-questions`, from `main` `6c9a0c5`; no database change, no new library, nothing in `packages/ai`):
  - **The chip (S11.4.2):** the answer's evidence line ("Checked against 2 QuickBooks rows") is a chip with a small arrow; it opens the rows drawer at the headline figure's rows, on top of the chat. Escape closes only the rows, and focus goes back to the chip. Where no drawer can open, the line stays plain text.
  - **The number goes along (S11.4.3):** "Ask about this" now sends the number it was pressed on (run, metric, month, case) with the question; the route checks its shape (a bad one is refused before any model call) and tells Nova, after its instructions, to answer that number first. The run named is only compared with the latest saved run: if they differ, Nova is told so, and the answer says "Your numbers were refreshed after this page opened, so this answer uses the newer ones." Typing over the question, or clearing the box, drops the number.
  - **The cash card** asks "What's behind our cash in the bank today?" (answered about cash in the bank on the stand-in).
  - **The rows drawer** gains "Ask Nova about this" beside "Open full table" for cash, projected runway, the four burns, MRR, ARR, net income and the lowest projected balance; it closes the drawer and writes the question into the chat.
- **A correction to the drawer list Arnav was shown:** writing the seam found two kinds where the stand-in answers a different number first. For MRR's moves (new, churned) it leads with total MRR; for the cash-out month it leads with runway in months. They are left out with the others, as is any case with no saved value (Best-case runway on the tour). **Not offered yet, for Nova's next backend turn:** Income, Expenses, Cost of goods sold, one vendor's spending, one customer's or one plan's MRR, MRR's moves, the cash-out month, single forecast months.
- **Tests:** Arnav's seam "Each question answers its own number": every card's question and every drawer question on the tour is answered with that number as its first figure, and the kinds left out get no question. Ordinary tests with the code: the note sent to Nova, the "refreshed" path, a bad number refused with no model call, the member path, the chip, the refreshed line, and Hide numbers over the chip and the note. App tests 369 of 369; lint and typecheck clean. Checked running on the practice tour (free stand-in, voice off, nothing spent). The "refreshed" line can't be made to show on the tour (it has one run), so it is covered by its tests only.
- **Arnav, 2 Dec 2026** (in this session, after chunk I was shown): **"You go with all recommended options and build. If there is no recomended then ask me if it needs for this sprint"**. From here, a choice with a recommended option is taken and written here as chosen under this rule; only a choice with none is asked, as "is this needed for this sprint?". The money rule, the coordinator's file calls and merges, and a cloud apply's own yes still stand.
- **PR #459 opened** under that rule (three commits: `ab92091`, `cb3b869`, `d74afd0`). Before the push: the format check, lint, typecheck and the full `pnpm test` (app 369, `packages/ai` 208).
- **"Test it yourself", run by Claude under the same rule**, on a freshly started server from this branch, practice tour, free stand-in only (every request `?practice=1`), no voice request, nothing spent. Steps 1–9 pass:
  - 1–3: the cash drawer shows "Open full table" and "Ask Nova about this"; pressing it closes the drawer and writes "What's behind our cash in the bank today?" unsent; the answer's first tile is cash in the bank.
  - 4–5: the chip opens "Rows behind cash in the bank, as of November 19, 2026" over the chat; Escape closes only the rows, and focus is back on the chip.
  - 6: the Net Cash Burn card's question is answered with Net Cash Burn for October 2026 first.
  - 7: on Spending, Expenses and one vendor have no "Ask Nova about this"; Net income has it.
  - 8: a written-in question cleared and replaced by "What is our MRR?" is sent without the number and answered about MRR.
  - 9: Hide numbers blurs the chip's count.
  - 10: the "refreshed" line: its tests only.

#### Chunk J · what gets saved for review (S11.4.5, S11.3.4)

**The goal:** a founder can say whether an answer helped, thumbs up or down with a short note if they like, and copy an answer to paste elsewhere. The StratiqAI team can see every answer the number checker blocked, so a wrong draft never shown to a founder can still be looked into. **It delivers:** thumbs and "Copy answer" on every answer, the feedback saved against that answer, the checker's blocked drafts saved, and a list of both in the admin console.

- **The go:** Arnav, 2 Dec 2026: "You go with all recommended options and build". Branched from chunk I's branch (`d74afd0`, PR #459), since J builds on I's card; `main` comes in by a merge commit once #459 is merged.
- **Choices taken under that rule** (each was the recommended option; none had to be asked):
  - **where it is kept:** two small tables in one database turn: `nova_answer_feedback` (one per answer, the asker's latest thumb and note) and `nova_checker_failures` (the checker's record: question, draft, the numbers that failed, attempt, model, prompt version). Kept as long as the chat (removed with it, and at 12 months). This needs the coordinator's database token and a `packages/db` file call (asked 2 Dec), and the cloud apply needs Arnav's own yes, asked on its own;
  - **who sees it:** following Arnav's earlier "Only with break-glass" for staff (30 Nov): admin and support staff see when, which company, the attempt, the model and how many numbers failed. The question, the draft, the numbers and a founder's note show only under an open break-glass for that company. Sales staff see none of it;
  - **the look:** a quiet row at the foot of each answer: thumbs up, thumbs down, "Copy answer". Either thumb opens an optional note box ("Anything to add? Optional", 500 characters) with Send; a second press changes the thumb, and the last one counts. "Copy answer" copies the answer's checked text with its "Checked against …" line and "numbers as of …";
  - **on the practice tour:** the row shows, nothing is saved, and a quiet line says "Practice tour: feedback isn't saved.";
  - **the admin list:** a "Nova review" page in the admin console with two lists, blocked answers and feedback, newest first;
  - **test seams, written first:** "Feedback goes to its own answer" (only the asker, on their own shown chat's answer; the practice tour saves nothing) and "Blocked drafts are logged, their words only under break-glass".

#### Chunk J · what was done so far (2 Dec 2026)

- **The screen half** (commit `76311e0` on `s11-j-review`, not pushed): the row at the foot of every answer (thumbs up, thumbs down, "Copy answer"); either thumb opens the optional note; on the practice tour "Practice tour: feedback isn't saved." and no request is sent; an answer that couldn't be saved can only be copied. The check behind the route (`lib/nova/feedback.ts`): only the asker, on an answer in their own shown chat; a bad body refused before the database is asked. App tests for these files 25 of 25; typecheck and lint clean; checked on the practice tour (no feedback or voice request).
- **Not test-first, once:** the feedback check was written a few minutes before its seam test, not after it. The test then passed at its first run, so it was never seen failing. Recorded here rather than redone; the database seam will be written and run red first.
- **The coordinator's database token, granted 2 Dec** for one migration, test `0021`, a new `packages/db/src/nova-review/` with its export line, the two tables in `database.types.ts` and Globex rows appended to `0011`. Its conditions: J is cut from `main` once #459 is merged (it was, as `d62d1c0`); no edit in `packages/ai` or to the chat files of #450; the admin page in a new folder only, no edit to `clients/`; the PR says that whichever of it and #402 merges second regenerates `database.types.ts`; the cloud apply waits for Arnav's own yes, asked after CI is green.
- **The database half** (migration `20261202141937_nova_review.sql`, written as `20261202150000` and renamed to the version the cloud stamped, contents unchanged):
  - `nova_answer_feedback`: one row per answer, the asker's latest thumb and an optional note (1–500 characters). The database itself checks it is an assistant answer in that company, in the asker's own shown chat, and that the server is acting for that person; on a change only the thumb and the note can move.
  - `nova_checker_failures`: the checker's record of a blocked draft (question, draft, the numbers that failed, attempt 1 or 2, model, prompt version), written only by the server acting for the chat's owner, never changed.
  - Both are removed with their chat (so the 30-day and 12-month clean-up needs no change), and every write is in the audit log without its words.
  - Reading: the asker reads their own thumbs; a company's notes and drafts only under an open break-glass. Admin and support staff get the summary lists (when, which company, attempt, how many numbers failed; up or down, whether there's a note) from two database functions that hold no words. Sales staff, and other companies, see nothing.
- **The wiring:** the route that saves a thumb (`/api/nova/feedback`) checks the person first, then the answer, then saves through the server acting for them; a reopened chat brings back the person's own thumbs, and still opens without them if they can't be read (found while writing the PR's checks, written test-first and seen failing); each blocked draft is logged against its chat (only for a saved chat; the practice tour logs nothing), and a failed log never stops the answer.
- **The "Nova review" page** in the admin console (`/admin/nova-review`, admin and support only): blocked drafts and founders' feedback, newest first. Without break-glass a row shows "Words hidden: open break-glass on the client's page to read them." with a link to that client. The admin menu gains "Nova review" (one line, the coordinator's file call, 2 Dec); sales staff see the link like the others but are sent back to the overview.
- **Not test-first, twice more:** the migration was written before its database test `0021`, and the checker log (`review-log.ts`) before its three tests. Both tests were then run and pass (the database test runs only in CI), but neither was seen failing first. Recorded here rather than redone.
- **Checked against E65:** the clean-up counts only chats, so the cascades leave `0020`'s clean-up results as they were. `0021` covers a thumb and a draft going with a removed chat, a thumb going with a removed answer, and (at the coordinator's ask) the existing clean-up emptying both tables on its 30-day and 12-month paths. 37 checks.
- **PR #460 opened** (head `6e0ac17` before the fix below). Before the push: the format check, lint, typecheck and the full `pnpm test` (app 385, `packages/ai` 208, `packages/db` 154).
- **"Test it yourself", steps 1–6, run by Claude under Arnav's rule** on a freshly started server (DEBUG cleared), practice tour, free stand-in, voice off, nothing spent. All pass:
  - 1: under the runway answer, thumbs up, thumbs down and "Copy answer";
  - 2–3: thumbs down is pressed, the note opens with "Practice tour: feedback isn't saved."; Send with a note sends no request;
  - 4: thumbs up then takes over, and still nothing is sent;
  - 5: "Copy answer" puts the answer on the clipboard, then "Built from 403 QuickBooks rows. Numbers as of Thu, 19 Nov 2026.";
  - 6: with Hide numbers on, the row stays.
  - Steps 7–10 wait for the cloud apply and need Arnav's own member and staff sign-ins.
- **Found in that run, fixed test-first** (`6bfa30c`): the in-app browser refuses the clipboard, yet the page said "Answer copied.", because it said so before the copy finished. Now it says "Answer copied." only once the words are on the clipboard; a refused copy says "Your browser blocked the clipboard. Select the answer and copy it instead." (as the board report does). The test was seen failing first.
- **The cloud apply** (Arnav, asked in this session: "Yes, add them now (Recommended)"): `nova_review` is in the cloud as `20261202141937`, both tables with RLS on, one read policy each, no rows. Its advisors then showed two new security warnings (lesson below) and one unindexed chat link.
- **The fix, under the coordinator's extended token** (migration `20261202143425_nova_review_server_only.sql`, written as `20261202160000` and renamed to the version the cloud stamped):
  - `nova_review_blocked` and `nova_review_feedback` now take the staff member's id and are the server's key only (revoked from everyone else, granted to `service_role`), as `open_break_glass` is. Inside, they check that id is active admin or support staff and read `words_open` from that person's own open break-glass.
  - The page calls them only after `requireStaff(['admin', 'support'])`, passing the session's own id, never one from the request (`reviewSummary(serverDb)` in `@stratiq/db`). The words are still read by the staff member's own client, under the tables' policies.
  - The (conversation_id, company_id) index replaces the chat-only one. The unused-index notes are left.
  - `0021` now checks: a signed-in person, even staff, and a signed-out one are refused (42501, the missing grant refuses first, E65); admin and support get the summary through the server's key; sales staff and a founder's id get nothing; `words_open` only with that person's open break-glass. 40 checks.
  - **Not test-first, again:** the migration was written before the `packages/db` test that checks its grants (which passed at once), and `0021` can only run in CI. Recorded here rather than redone.
  - CI green on `e2a67a6` (run 46902996392, pgTAP 17 files, 371 tests, `0021` ok).
  - **The second apply** (Arnav, asked in this session: "Yes, apply it now (Recommended)"): in the cloud as `20261202143425`. Both functions are SECURITY DEFINER with an empty search path, runnable by the server's key only (not by signed-in or signed-out callers). Security advisors: the two warnings are gone, nothing new (the same three server-only INFO notes and two auth warnings). Performance: the blocked drafts' unindexed chat link is gone; the new index shows as unused, like the others on empty tables.
- **Seen in passing, not chunk J's:** with Hide numbers on, a month and year in an answer's words ("November 2027") stays readable while the tiles blur. Left for the coordinator to place.

### S11 · Wave 3, turn 2b (Nova's scenario tools, backend only) — briefing (2 Dec 2026)

Stream `w3-s11-tools`, under the Wave 3 coordinator, beside S10's screens (`w3-s10-screens`). Opened on Arnav's "Go alongside STEN screens now" in the coordinator session (2 Dec); that go opens the stream only. Owns `packages/ai` and `docs/ai`; everything else by file call; never `apps/app` or `packages/ui`; dev port other than 3000.

#### In one line
Nova answers what-if and hiring questions: Base, Best and Worst side by side, the founder's saved what-if with its versions and reasons, the decisions history, and "Can I afford two engineers?" with the new cash-out month, labelled Custom.

#### What is on `main` (`b02642b`, checked 2 Dec)
- `get_scenarios`, `get_assumptions` and `get_decisions` exist in the toolset (from November) and work on the in-memory test reader. On real numbers, `engineRunReader` lists all three as "not available yet" and returns nothing.
- S10's backend is merged: `assumption_sets`, `decision_events`, Nova's frozen prediction, `decisionReads` (versions, history, predictions, the saved what-if line) and `trialRun` (the engine's Custom forecast on the latest saved run, in memory) in `@stratiq/db/decisions`.
- Base, Best and Worst are in every saved run, read through `@stratiq/db/engine-runs`.
- Nova's import wall allows only `@stratiq/db/engine-runs`. The decisions reads come in the way the sync time does: the chat route passes a read-only helper into the reader (a few lines in the route, the screens stream's file).
- The November tools use older names for decision kinds and an older what-if shape (no hires); they are reshaped to S10's records.

#### Pieces (every block of this turn placed, E31)

| Piece | Blocks | What it delivers |
|---|---|---|
| **K** · the three tools on real numbers | S11.1.1 (`get_scenarios`, `get_assumptions`, `get_decisions`), plus the stand-in's "what changed" fix | Side by side on saved Base/Best/Worst; the saved what-if, its versions and reasons; the decisions history, newest first; the question bank and the tools page updated |
| **L** · the hire question | S11.8.7 | "Can I afford two engineers?": the engine tries the hire on the saved numbers (nothing saved), labelled Custom, the new cash-out month beside Base's; its eval question passes on the stand-in |

**Not in this turn:** `get_action_items` (Arnav, 30 Nov: "Done without it").

#### Arnav's words (2 Dec 2026, in this stream, multiple choice)
- The split: **"Two pieces (Recommended)"**: K, then L, each shown and each with its own go.
- Where the hire answer comes from: **"Nova tries it, nothing saved (Recommended)"**. The engine works the hire out on the saved numbers, as the Decision Lab sliders do; Nova does no sums, labels it a Custom what-if, and the checker checks every figure. Rule 1 reads, for what-ifs: saved runs, or the engine's trial on them.
- The monthly cost when the founder doesn't say: **"Ask once, founder types it (Recommended)"**. Nova never guesses a salary.
- The start month when not said: **"Next month, said in the answer (Recommended)"**.
- The stand-in's "what changed" gap: **"Fix it in piece K (Recommended)"**.
- The rows drawer's eight kinds Nova can't answer yet: **"Later, after S11 (Recommended)"**. Kept for Nova's next backend turn.
- The non-atomic per-person limits: **"Before real Claude goes live (Recommended)"**.
- The chat route's onboarding and practice-company checks: **"Before real Claude goes live (Recommended)"**.
- The go, asked on its own: **"Yes, start piece K now"**. This is the go for **piece K only**.
- Reminder given at the briefing: the one real-Claude run of the question bank (about $1–3) is asked on its own before S11 closes ("One real run, later").
- The test seams for piece K (multiple select, all four): **"Side by side matches (Recommended)", "What-if stays out (Recommended)", "What-ifs and history (Recommended)", ""What changed" answers (Recommended)"**.

- What Nova says on the practice tour and practice company, where nothing can be saved (asked after the coordinator granted the route file): **"Nothing saved yet (Recommended)"**.

#### Done after "go" (piece K, 2 Dec 2026, branch `s11-k-scenario-tools`, merged as #462, `a57c1da`)

Arnav: "Yes, commit it", "Yes, push and open it (Recommended)", "Merge once the CI is green". S10's #463 merged first, so `main` (`116c23a`) came in by a merge commit (`461b701`); CI passed on it (run 46947218426), and the coordinator merged on Arnav's "merge whichever is green" in its session.
- **`get_scenarios` on real numbers:** Base, Best and Worst side by side from the saved run (growth rates, runway, cash-out month, or the lowest balance where cash does not run out), each rate's window looked up, the whole-history notes in plain words, a second-year cash-out month marked lower confidence. Practice company, as in the answer key: Base November 2027 (13 months), Worst July 2027 (9), Best does not run out (lowest $467,422.94, June 2027).
- **A leak closed:** the reader used to file a saved what-if's rows (scenario `custom`) under "actual", so once S10 saves a what-if line into every run, its runway could have shown up as today's. The reader now reads only Base, Best and Worst; the what-if line comes only through S10's own read, only when the founder asks about it. A test asks every number through every tool with and without a saved what-if and gets identical answers.
- **`get_assumptions` and `get_decisions` on S10's records:** the saved what-if (version in use and the two before it: date, reason quoted, growth rates, caps, hires; anything left out said in words) and the decisions history in fixed words, newest first. Nothing saved: "You haven't saved a what-if yet." / "No decisions are recorded yet." No names, no Nova prediction (S12).
- **How they arrive:** Nova's code still reads only the engine's runs (import wall). The chat route hands S10's reads in (`whatIfs: decisionReads(userDb)` beside `syncStatus`, the signed-in person's client, so RLS applies): two lines in `route.ts`, on the coordinator's file grant (w3-s10-screens confirmed it doesn't touch that file), in this piece's PR. The practice tour and practice company pass a reader that finds nothing saved (`NO_SAVED_WHAT_IFS`), so Nova says "You haven't saved a what-if yet." / "No decisions are recorded yet." there too. A contract test holds S10's read API and Nova's shape together.
- **"What changed last month?"** now answers with Gross Burn and MRR and what moved each, each named ("Gross Burn went down $2,318.88"). A question about one case ("…in the worst case?") reads that case alone; side by side only when asked to compare.
- **Question bank:** 68 of 68 on the free stand-in (two new questions: "What decisions have we made?", "What changed last month?"; "Compare our scenarios side by side" and "What does my Custom scenario say about runway?" now answer). The hire question still says "I don't have that yet" until piece L.
- Checks in the worktree: format, lint (import walls), typecheck, 221 tests in `packages/ai`; the app's Nova tests (107) still pass with the new stand-in. Docs: `docs/ai/tools.md`, `wiring.md`, `eval.md`.

#### Piece L (S11.8.7, the hire question): briefed and started, 2 Dec 2026
- Briefing given after K merged: Nova answers "Can I afford two engineers?" with the engine's trial on the latest saved run, nothing saved, labelled Custom, the new cash-out month beside Base's; the cost asked once; next month when no start is said; the route hands S10's trial in, as it does the saved what-ifs.
- Arnav's go, asked on its own: **"Yes, start piece L now"**.
- Where: branch `s11-l-hire-question` from `main` `a57c1da` (green, run 46949924842), in the `stratiqai-v1-s11k` worktree. A fresh worktree's install died for lack of memory (1.8 GB free of 16 GB, other sessions running), so the installed K worktree, its branch merged, carries L.

#### Done after "go" (piece L, 2 Dec 2026, not yet committed)
- **`try_hire`**, Nova's tenth tool (it saves nothing): people and each person's monthly cost (required), start month (optional). It asks S10's `trialRun` (the Decision Lab's own trial) through `tryWhatIf`, passed in by the chat route; Nova adds, subtracts and compares nothing. It says back what was tried, then when cash would run out with the hire (or the lowest balance), beside Base, all labelled Custom.
- On the practice company: two engineers at $10,000 a month each from December 2026 run out in August 2027 (10 months), against Base's November 2027. The test checks Nova's figures against the engine's own trial, and a $0 hire against Base (answer key: November 2027, 13 months).
- **The cost asked once:** "Can I afford two engineers?" now asks "What will each person cost a month, all in? Type the amount and I will try it on your numbers." (options "I'll type the amount", "I'm not sure yet"); the reply ("$12,000 a month each, starting in March 2027") joins the question it answers. The S11.8.3 test that had "Can I afford two engineers?" answered without a question now follows this choice.
- **Next month, said:** with no start month, "You didn't say when they start, so I used next month."
- **The Custom gate** opens for a hiring what-if (or the reply to the cost question) only; other what-ifs (a revenue drop, prices) are unchanged.
- **Question bank:** 70 of 70 on the free stand-in ("What if we hire two engineers at $10,000 a month each?" now answers; two new questions). The eval passes S10's trial in as the route will.
- **The route** (`route.ts`, on the coordinator's file grant): `trialRun` added to the `@stratiq/db/decisions` import; `tryWhatIf` on the member reader with `supabaseEngineReadSource(userDb)` (RLS), and on the two practice readers with `practiceSource`. The company tried is always the route's own; a test shows a tool call naming another company is refused before anything is tried, and S10's own check keeps Arnav's limits (no looser check in Nova).
- Checks: format, lint, import walls, typecheck (ai and app), 232 tests in `packages/ai`, the app's Nova tests 107/107. Docs: `docs/ai/tools.md`, `pipeline.md`, `wiring.md`, `eval.md`, `README.md`; CHANGELOG and PROGRESS.

### S11 closed (3 Dec 2026)

- **Arnav, 3 Dec, in the Wave 3 coordinator session:** "So you do these demos and test on your own, and tell me. If everything passes, you close all these three links." After the coordinator's report, asked on its own: **"Close S11 now (Recommended)"**. That is S11's "Move to the next sprint".
- **The demo, run by the coordinator on `main` `fe00864`** (practice tour, the free stand-in, nothing charged):
  1. pass: "How long is my runway?" gives 13 months projected, with 9.79 months current beside it. It shows Low with its reason and "These numbers cover up to November 19, 2026", and its chips open the rows (the cash-out month opens to Available Cash and each month's Base ending cash).
  2. pass: "What's our MRR in Stripe?" gives MRR $17,200, Stripe-style $17,200 and a gap of $0, checked against 10 Stripe invoices.
  3. pass: "What decisions did we make last quarter?" answers "I don't have that yet … No decisions are recorded yet. Saving a what-if with a reason, or confirming a bank account, adds one."
  4. pass: "Can I afford two engineers?" asks the cost; "$12,000 a month each" gives "Custom scenario, not your base forecast: … cash would run out in July 2027 … On Base … November 2027", saying it used next month.
  5. pass: `main`'s CI run 46984537060 shows the question bank at 70 of 70, release bar met (free stand-in only).
- **Hide numbers:** tiles blur, and months in Nova's sentences stay readable. Arnav: **"Keep dates readable (Recommended)"** (as in S9 B).
- **Left open, by his close:** chunk J's signed-in steps 7–10 (a member's thumbs and note; the admin and support review page; break-glass; sales staff sent back). No sales-staff login exists. They are covered by the app's tests and pgTAP `0021`, for Arnav to try any time.
- **Still to decide:** the real-Claude run of the question bank (about $1–3 a run); the free stand-in stays until his yes. Also `get_action_items` (with S13).
- **Lessons:** the six below not yet in `10` were copied there as E71–E76.

### Lessons to add

- **30 Nov · a Python helper turned `\b` into a control character.** Code edits were written through a small Python script with plain (not raw) strings, so the regex word boundary `\b` became a backspace character in three files. The lint rule `no-control-regex` caught it before any push. Why: Python reads `\b` in a plain string as backspace. Rule: edit code with the Edit tool, or with raw strings (`r"..."`) in a script file; after a scripted edit, search the changed files for control characters before committing.
- **30 Nov · a multi-file edit script stopped halfway (w2-s11).** One Python script (raw strings, E44 kept) edited five files, each edit guarded by an `assert` on its anchor text. Prettier had re-wrapped one anchor, so the script stopped at the second file, leaving the first edited and the rest not; tests went red until the rest were applied by hand. Nothing was committed in between. Why: the anchors were taken from memory of the file before formatting. Rule: one file per edit script (or check every anchor before writing any file), and read the current text after a formatter has run.
- **30 Nov · the commit-message hook takes one block ID (w2-s11).** A review-fix commit headed "S11.8.1, S11.8.2, S11.8.6: …" was refused by the hook; nothing was lost. Rule: head a commit spanning several blocks with one block ID and name the others in the body.
- **30 Nov · a late review fix turned one database test red (w2-s11, #448).** After the review, the server's insert rights on `conversations` were narrowed to four columns. The test "a new chat starts shown" still expected the trigger's error (23514), but the grant now refuses first (42501). CI's first run: 45 of 46. The protection held either way; nothing reached `main` or the cloud. Why: the database tests run only in CI, and a fix that changes which layer refuses was not checked against each `throws_ok`'s expected code. Rule: after changing grants or triggers, go through every `throws_ok` that touches the changed table and confirm which layer now refuses first, before pushing.
- **2 Dec · a recommendation put to Arnav before the rule behind it was read (w3-s11, chunk H).** Claude recommended "Nova rounds like the page" (9.79 → 9.8 months) and Arnav chose it. Only then did the reading show that Nova's number checker refuses "9.8" on purpose: runway is cut down, never rounded up (`docs/ai/checker.md`, ADR-0042: "two decimals, rounded down"). The page's own formatter (`monthsX100`) rounds up, so it was the page that broke the rule. Nothing was built; the question went back to Arnav with the facts. Why: the options were written from what showed on screen, not from the rules for that number. Rule: before recommending a change to how any number is written, read that number's rule (the checker's table, the ADRs) first.
- **2 Dec · a page-wide replace reached a list it wasn't meant for (w3-s11, chunk H).** To turn the new "1–2." step lines into sub-bullets, a regex replaced every indented "N. " line on S11's page. It changed 13 lines, not 10: an older numbered list (the chunk G items left open) was hit too. Seen at once from the count; those three lines were put back by hand before the mirror or any commit. Why: the pattern was scoped to the shape of the lines, not to the section. Rule: on a long page, edit the new lines with the Edit tool, or limit a scripted replace to the section's line range and check the count matches before writing.
- **2 Dec · a new terminal tab still had `DEBUG=*` (w3-s11, chunk I).** After `DEBUG` was removed from Arnav's Windows account, a dev server started in a new Terminal-panel tab printed request internals again, because the desktop app (started before the removal) still hands its old environment to new tabs. It was stopped within seconds; the lines were only on that local screen, which was closed, and no log file holds them. Why: removing a user variable reaches only programs started afterwards. Rule: until the app is restarted, clear it in the tab first (`$env:DEBUG = ''`), then start the server, and read the first lines before using it.
- **2 Dec · a new summary function broke the 20 Nov advisor rule, and only the cloud's advisors saw it (w3-s11, chunk J, #460).** After `nova_review` was applied to the cloud (Arnav: "Yes, add them now (Recommended)"), the security advisors showed two new warnings, `authenticated_security_definer_function_executable`, on `nova_review_blocked` and `nova_review_feedback`. Since `advisor_fixes` (20 Nov) the rule has been that no SECURITY DEFINER function in `public` is callable by a signed-in person: the server calls it with its own key after checking the session, and passes the staff member in. Nothing leaked: a non-staff caller and sales staff get an empty list, and the tables are empty. Why: the functions were modelled on the tables' policies, not on `advisor_fixes`, and CI's schema lint doesn't run Supabase's advisors. Rule: before writing a `public` function that is SECURITY DEFINER, read `advisor_fixes`; make it the server's key only, with the acting person as an argument.
- **2 Dec · the 30 Nov `\b` lesson broken again, plus a line-ending slip (w3-s11, piece K).** A Python edit run from a Bash heredoc wrote `\b` as a backspace in `standin.ts` (Git Bash's command wrapping halved the backslashes before Python saw them), and Python's default text mode on Windows wrote three files with CRLF line endings. Both were seen from the output (a regex missing its `\b`, git's CRLF warning) and fixed by a byte-level script before any commit; tests, lint and prettier pass. Why: the 30 Nov rule was read but the script was still sent inline through Bash. Rule: edit code with the Edit tool; when a script is needed, write it with the Write tool to the scratchpad, open files with `newline=''`, and search the changed files for control characters and CRLF before committing.
- **2 Dec · a latent leak found while building (w3-s11, piece K).** The engine reader mapped any scenario it didn't know, including `custom`, to "actual". Harmless while runs held no Custom rows, but S10's "Redraw on new numbers" saves the latest what-if's line into every run, so a saved what-if's runway could have answered "How long is my runway?". Found by the "What-if stays out" test before anything shipped; fixed by reading only Base, Best and Worst. Why: a fallback written before Custom rows existed in runs. Rule: a mapping from stored kinds to the AI's kinds lists the kinds it accepts and drops the rest; never a default that files the unknown under "actual".
- **30 Nov · E38 broken once more.** After the code review, the last docs commit was staged, its `git diff --cached --stat` printed and the commit made in one chained command. It held exactly the three expected docs files (checked after with the commit list), so nothing went wrong. Why: the end of a long run, and a docs-only change felt safe. Rule: E38 stands as written; no size or file-type exception.
