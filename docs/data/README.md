# Data

Canonical schema, data dictionary, the machine-readable metric source map, the practice company and its answer key.

Back to the [docs index](../README.md).

**Status (19 Nov 2026, stabilization ST4).**

- Arnav decided every data-meaning question in ST4 (ADR-0041 to ADR-0059).
- **The S5.2 canonical tables are not built yet.** There are no migrations for `connections`, `raw_records`, `qb_*`, the Stripe tables, `counterparties` or `record_links`.
- The metric map and the canonical shapes below describe the fields those tables must hold. The engine is tested on fixture files with those shapes.
- S5.2 is the next data work in plan order.

## Contents

- [practice-company.md](practice-company.md): who the practice company is, its timeline, and every planted edge case.
- [canonical-shapes.md](canonical-shapes.md): every cleaned row type and field the engine reads.
- [answer-key.md](answer-key.md) and `answer-key.csv`: the expected value of every V1 metric, worked independently of the engine. Awaiting owner sign-off.
- [answer-key-format.md](answer-key-format.md): the answer key's columns and metric names, and how the raw files are read.
- [metric-map.yaml](metric-map.yaml): the metric source map as code. One entry per V1 metric: the tables and fields it may read, its edge cases and its test. `pnpm docs:metrics` turns it into the engine's guard and the pages in [`docs/engine/metrics/`](../engine/metrics/README.md).
