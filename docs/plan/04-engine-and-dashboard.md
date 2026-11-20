> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/04-engine-and-dashboard.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 4 · Engine and dashboard (S8, S9, S10)

Back to the [master plan](README.md) · [all sprints](sprints/README.md)

> **Since 20 Nov 2026 every sprint has its own page** in [`sprints/`](sprints/README.md), with what it does in simple words, where it stands and its dependencies. This page is now an index. The original is kept in [`archive/phase-files-2026-11-20/04-engine-and-dashboard.md`](archive/phase-files-2026-11-20/04-engine-and-dashboard.md).

The rule for this phase: **calculate once, save it, and let everything else read it.** The engine is pure TypeScript with no network or database calls inside it, so it can be tested against the signed answer key. Every result belongs to a saved run that is never overwritten. The dashboard, the email and the AI CFO all read the same run.

## Sprints in this phase

- [S8 · Engine v1: one set of numbers](sprints/S08-engine-v1-one-set-of-numbers.md): The engine: the maths that turns the books into numbers (cash, burn, MRR, runway, a 24-month forecast, Base/Best/Worst). It runs once, saves the result forever, and must match the signed answer key exactly.
- [S9 · Dashboard on real numbers](sprints/S09-dashboard-on-real-numbers.md): The dashboard on real numbers: Nova's screens (ported in S2) now read the saved engine run. Every number can be clicked to see the rows behind it, and matches Stripe and QuickBooks or explains why not.
- [S10 · Scenarios and financial memory](sprints/S10-scenarios-and-financial-memory.md): Scenarios and financial memory: try a Custom "what if" (from Nova's Decision Lab), watch the chart change, save it with a reason, and see every past change: who, when and why.
