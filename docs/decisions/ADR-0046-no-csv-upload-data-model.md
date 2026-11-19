# ADR-0046 · No CSV upload: confirmed for the data model

- **Plan ID:** S5.1.5 (DEC-18)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.5)

## Context

[ADR-0032](ADR-0032-no-csv-upload.md) already decides that V1 has no CSV upload. Block S5.1.5 asks for the decision to be closed in S5, where the data model is agreed.

## Decision

ADR-0032 stands. This ADR records what it means for the data model:

- The canonical shapes and the fixtures are designed for the two connectors only: QuickBooks and Stripe.
- Nothing in the engine reads an uploaded file.

## Why

- Every number must trace to source rows with source IDs (OQ21). An uploaded file has none we can trust.
- One way in keeps the checks simple.

## Consequences

- There is no "upload" source type in the canonical shapes.
- A broken connection keeps the last synced data and shows a notice. It does not fall back to upload (OQ4).
- Adding upload later means a new source type and its own checks, not a change to the engine rules.
