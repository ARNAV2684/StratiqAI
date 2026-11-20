> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S11-grounded-ai-cfo-chat.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S11 · Grounded AI CFO chat

[Master plan](../README.md) · [All sprints](README.md) · previous: [S10](S10-scenarios-and-financial-memory.md) · next: [S12](S12-memory-that-compounds-the-hero.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Nova answers money questions, but only from saved numbers. It shows its sources and how fresh the data is, and says plainly what it doesn't know. A number checker blocks any made-up number.

## Where it stands (20 Nov 2026)

S11.1–S11.3 (tools, answer pipeline, number checker) fixed and parked on `parked/s11-ai-cfo` (draft #380), on top of the engine core. The rest not started.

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
