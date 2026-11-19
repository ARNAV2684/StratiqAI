# Data

Canonical schema, data dictionary, the machine-readable metric source map, the practice company and its answer key.

Back to the [docs index](../README.md).

## Contents

- [practice-company.md](practice-company.md): who the practice company is, its timeline, and every planted edge case.
- [canonical-shapes.md](canonical-shapes.md): every cleaned row type and field the engine reads.
- [answer-key.md](answer-key.md) and `answer-key.csv`: the expected value of every V1 metric, worked independently of the engine. Awaiting owner sign-off.
- [answer-key-format.md](answer-key-format.md): the answer key's columns and metric names, and how the raw files are read.
- [metric-map.yaml](metric-map.yaml): the metric source map as code. One entry per V1 metric: the tables and fields it may read, its edge cases and its test. `pnpm docs:metrics` turns it into the engine's guard and the pages in [`docs/engine/metrics/`](../engine/metrics/README.md).
