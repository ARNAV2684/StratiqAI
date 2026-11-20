> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S12-memory-that-compounds-the-hero.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S12 · Memory that compounds (the hero)

[Master plan](../README.md) · [All sprints](README.md) · previous: [S11](S11-grounded-ai-cfo-chat.md) · next: [S13](S13-watch-action-required-and-the-morning-email.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Memory that compounds (the hero): Nova remembers the founder's decisions, plans and context, shows exactly what it remembers, lets them correct or forget it, and gives better answers over time.

## Where it stands (20 Nov 2026)

Not started.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md) |
| **Needs from outside** | An embeddings provider (DEC-11, chosen in a spike here). |
| **Sprints that need this one** | [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md) |
| **Note** | Nova's Memory page (ported in S2) gets real memories here. |

## Background (from Phase 5 · The AI CFO, our hero (S11, S12))

**The AI CFO is called Nova (Arnav, 20 Nov 2026, L17).** Its screens (the companion, the console, the command bar, the Memory page) come from Arnav's Nova frontend, ported in S2. In the YC demo, Nova's answers were canned (`src/nova/brain.ts`); S11 replaces them with grounded answers.

The website promises "financial memory that compounds" and "the same question gets a smarter answer over time". These two sprints deliver that promise without ever letting the AI make up a number.

**Three rules for the AI CFO:**
1. **Numbers only from saved runs.** The AI gathers facts with tools; it never does sums itself. A checker blocks any number that isn't in the facts.
2. **Memory adds context, never numbers.** What it remembers (decisions, plans, reasons) shapes the answer; the figures still come from the run.
3. **It says what it doesn't know.** Missing data, stale data, short history or a lower-confidence forecast are stated plainly.

## The plan: goal, demo, chunks and blocks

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

### S12.8 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). **Watch out:** Nume already has a "Memory" item in its sidebar, so "has memory" alone is not StratiqAI's edge. The edge is the *why* behind each decision plus Nova's track record. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S12.8.1 | `FE` Memory card on real memories (look from S2.6.17): the decision, the reason, Nova's prediction, what happened, where it came from ("You told me" · "Nova found" · "You confirmed"); extends S12.4 | Works |
| S12.8.2 | `BE` Prediction vs outcome: for each decision with a saved prediction (S10.6.3), fill in "what happened" from later runs (feeds S12.5.1) | Tests |
| S12.8.3 | `FE` Track record panel on Memory and in the onboarding first look (S2.6.18 + S8.8.1) | Shows the practice company's replayed history |
| S12.8.4 | `DOC` The Memory page leads with "why" and the track record, not with "memory" alone | Copy reviewed by Arnav |

### Later (not V1)

Voice for Nova (unless Arnav moves it into V1 in S2.1.4), weekly recap email, team-shared memories with per-person privacy, memories from documents (board decks, budgets).
