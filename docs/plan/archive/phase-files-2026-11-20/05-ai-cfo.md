> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/05-ai-cfo.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 5 · The AI CFO, our hero (S11, S12)

Back to the [master plan](README.md).

**The AI CFO is called Nova (Arnav, 20 Nov 2026, L17).** Its screens (the companion, the console, the command bar, the Memory page) come from Arnav's Nova frontend, ported in S2. In the YC demo, Nova's answers were canned (`src/nova/brain.ts`); S11 replaces them with grounded answers.

The website promises "financial memory that compounds" and "the same question gets a smarter answer over time". These two sprints deliver that promise without ever letting the AI make up a number.

**Three rules for the AI CFO:**
1. **Numbers only from saved runs.** The AI gathers facts with tools; it never does sums itself. A checker blocks any number that isn't in the facts.
2. **Memory adds context, never numbers.** What it remembers (decisions, plans, reasons) shapes the answer; the figures still come from the run.
3. **It says what it doesn't know.** Missing data, stale data, short history or a lower-confidence forecast are stated plainly.

---

## S11 · Grounded AI CFO chat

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

---

## S12 · Memory that compounds (the hero)

**Goal:** the AI CFO remembers the founder's decisions, plans and context from past conversations, shows exactly what it remembers, lets the founder correct or forget it, and uses it to give better answers over time.

**Done when (demo):**
1. In one conversation the founder says "we're hiring two engineers in Q1 and raising in March". The AI asks to remember it, and it appears on the "What I remember" page with its source.
2. A week later (simulated), "Can I afford to hire?" brings up those plans, past decisions and the latest numbers in one grounded answer.
3. The founder edits one memory and forgets another; both changes take effect in the next answer.
4. The morning brief on Home combines the overnight changes with relevant memories, in plain English.
5. Memory tests show recall works and forgotten items never return.

**Sections:** §6. **Depends on:** S10 (decisions history), S11 (chat).

### S12.1 · Memory model

| ID | Block | Done when |
|---|---|---|
| S12.1.1 | `DEC` Memory types: **decisions** (from Decisions history), **assumptions** (versioned), **plans and goals** ("raise in March"), **context** ("we sell annual plans to universities"), **preferences** ("short answers, show the maths"), **conversation summaries** | ADR + `docs/ai/memory-model.md` |
| S12.1.2 | `DB` `memories`: type, text, structured fields (dates, amounts the founder stated), source (message or event), status (proposed, confirmed, edited, forgotten), valid from/to, confidence, author | Migration + types |
| S12.1.3 | `SEC` RLS: only the company's members see its memories; staff can't by default | RLS tests |

### S12.2 · Capturing memories

| ID | Block | Done when |
|---|---|---|
| S12.2.1 | `BE` After each conversation, a background job (Haiku) proposes memories with the exact sentence they came from | Proposals created |
| S12.2.2 | `FE` In the chat, "Want me to remember that?" with keep / edit / no | Works |
| S12.2.3 | `BE` Founder commands: "remember that…", "forget that…", "that's no longer true" | Handled reliably in tests |
| S12.2.4 | `BE` Decisions history events become memories automatically (no question needed) | Events appear as memories |
| S12.2.5 | `BE` Conflicts: when a new statement contradicts an old memory, the newer one wins and the AI asks once to confirm | Tests |

### S12.3 · Recall

| ID | Block | Done when |
|---|---|---|
| S12.3.1 | `DEC` `SPIKE` Embeddings provider (DEC-11), compared on recall quality and cost with our own test set | ADR |
| S12.3.2 | `DB` pgvector index on memories and conversation summaries | Migration |
| S12.3.3 | `BE` Recall step before answering: structured filters (type, dates, topic) + semantic search; top few memories with their sources | Recall tests pass |
| S12.3.4 | `BE` Memories enter the answer as context with sources; the checker still allows only run numbers or numbers the founder stated in a memory (labelled "you told me") | Tests |
| S12.3.5 | `BE` Stale memory handling (plans in the past, expired context): ask or mark outdated | Tests |

### S12.4 · "What I remember" page

| ID | Block | Done when |
|---|---|---|
| S12.4.1 | `FE` Nova's Memory page (ported in S2) shows real memories: a list by type, each with where it came from (the message or event) | Works |
| S12.4.2 | `FE` Edit, forget (gone for good) and "pause memory" | Works and is logged |
| S12.4.3 | `FE` Memory chips in answers ("using: hiring plan, 12 Nov") that open the memory | Works |

### S12.5 · Answers that get smarter over time

| ID | Block | Done when |
|---|---|---|
| S12.5.1 | `BE` Answers connect past decisions with outcomes ("last time you raised prices, churn stayed flat"), only from saved runs and decisions | Eval questions pass |
| S12.5.2 | `TEST` "Month 1 vs month 6" eval: the same question with and without memory; the memory answer must be more specific and still pass the checker | Eval report |

### S12.6 · Proactive morning brief

| ID | Block | Done when |
|---|---|---|
| S12.6.1 | `BE` Facts for the brief: the run-to-run diff, new action items, relevant memories (e.g. "your raise is 4 months away; runway is 7.2 months") | Fact pack built |
| S12.6.2 | `BE` Wording by the AI, checked by the number checker | Checker passes |
| S12.6.3 | `FE` Shown on Home ("since yesterday") and used in the morning email (S13) | Visible in both |

### S12.7 · Memory evaluation and trust

| ID | Block | Done when |
|---|---|---|
| S12.7.1 | `TEST` Recall tests: the right memory is used; forgotten memories never come back; another company's memories are never seen | Tests in CI |
| S12.7.2 | `TEST` Contradiction and staleness tests | Tests in CI |
| S12.7.3 | `DOC` Memory privacy note for founders (what is remembered, how to see, edit and delete it) | Linked from the memory page |

### Later (not V1)

Voice for Nova (unless Arnav moves it into V1 in S2.1.4), weekly recap email, team-shared memories with per-person privacy, memories from documents (board decks, budgets).
