> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/05-ai-cfo.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 5 · The AI CFO, our hero (S11, S12)

Back to the [master plan](README.md) · [all sprints](sprints/README.md)

> **Since 20 Nov 2026 every sprint has its own page** in [`sprints/`](sprints/README.md), with what it does in simple words, where it stands and its dependencies. This page is now an index. The original is kept in [`archive/phase-files-2026-11-20/05-ai-cfo.md`](archive/phase-files-2026-11-20/05-ai-cfo.md).

**The AI CFO is called Nova (Arnav, 20 Nov 2026, L17).** Its screens (the companion, the console, the command bar, the Memory page) come from Arnav's Nova frontend, ported in S2. In the YC demo, Nova's answers were canned (`src/nova/brain.ts`); S11 replaces them with grounded answers.

The website promises "financial memory that compounds" and "the same question gets a smarter answer over time". These two sprints deliver that promise without ever letting the AI make up a number.

**Three rules for the AI CFO:**
1. **Numbers only from saved runs.** The AI gathers facts with tools; it never does sums itself. A checker blocks any number that isn't in the facts.
2. **Memory adds context, never numbers.** What it remembers (decisions, plans, reasons) shapes the answer; the figures still come from the run.
3. **It says what it doesn't know.** Missing data, stale data, short history or a lower-confidence forecast are stated plainly.

## Sprints in this phase

- [S11 · Grounded AI CFO chat](sprints/S11-grounded-ai-cfo-chat.md): Nova answers money questions, but only from saved numbers. It shows its sources and how fresh the data is, and says plainly what it doesn't know. A number checker blocks any made-up number.
- [S12 · Memory that compounds (the hero)](sprints/S12-memory-that-compounds-the-hero.md): Memory that compounds (the hero): Nova remembers the founder's decisions, plans and context, shows exactly what it remembers, lets them correct or forget it, and gives better answers over time.
