# Data

Canonical schema, data dictionary, the machine-readable metric source map, the practice company and its answer key.

Back to the [docs index](../README.md).

**Status (26 Nov 2026, S5).**

- Arnav decided every data-meaning question in ST4 (ADR-0041 to ADR-0059).
- **The S5.2 tables are built** (migration `20261126142429_canonical_data.sql`): connections and sync runs, the raw store, the QuickBooks and Stripe cleaned rows, counterparties and record links, with the flags and row-level security. Every column is in the [dictionary](dictionary.md).
- `pnpm fixtures:load` loads the practice company into the database the app points at, as the test company Practice Co (S5.5.1). CI runs it on its throwaway database.
- The answer key is used as a working baseline; the owner's sign-off is still to come (Arnav, 26 Nov: "Use it now, ask owner").

## Contents

- [dictionary.md](dictionary.md): every table and column that holds a company's books, in plain English, with examples (S5.2.8).
- [practice-company.md](practice-company.md): who the practice company is, its timeline, and every planted edge case.
- [canonical-shapes.md](canonical-shapes.md): every cleaned row type and field the engine reads.
- [answer-key.md](answer-key.md) and `answer-key.csv`: the expected value of every V1 metric, worked independently of the engine. Awaiting owner sign-off.
- [answer-key-format.md](answer-key-format.md): the answer key's columns and metric names, and how the raw files are read.
- [metric-map.yaml](metric-map.yaml): the metric source map as code. One entry per V1 metric: the tables and fields it may read, its edge cases and its test. `pnpm docs:metrics` turns it into the engine's guard and the pages in [`docs/engine/metrics/`](../engine/metrics/README.md).
- [stripe-mrr-reconciliation.md](stripe-mrr-reconciliation.md): our MRR inputs against Stripe's own MRR on the practice sandbox ($17,200 both, 27 Nov 2026), and every reason the two may differ (S6.6.3).
- [qb-export-check.md](qb-export-check.md): our QuickBooks ledger against the owner's export of the demo company (all 335 lines, every closing balance, 0 gaps against QuickBooks' own reports, 29 Nov 2026), S7.5.3.
