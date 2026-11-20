> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S10-scenarios-and-financial-memory.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S10 · Scenarios and financial memory

[Master plan](../README.md) · [All sprints](README.md) · previous: [S9](S09-dashboard-on-real-numbers.md) · next: [S11](S11-grounded-ai-cfo-chat.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S10.md` (written during the walk)

## In simple words

Scenarios and financial memory: try a Custom "what if" (from Nova's Decision Lab), watch the chart change, save it with a reason, and see every past change: who, when and why.

## Where it stands (20 Nov 2026)

Not started.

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
