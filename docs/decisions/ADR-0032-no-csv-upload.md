# ADR-0032 · No CSV upload in V1

- **Plan ID:** DEC-18
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST1). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.5)

## Context

A CSV file upload was considered as a fallback way to get data in when a connector is not available.

## Decision

There is no CSV upload in V1. Data comes in through the connectors only: QuickBooks and Stripe.

## Why

- Every number must be traceable to its source rows; uploaded files are much harder to trust and check.
- It keeps V1 small for one builder.

## Consequences

- CSV uploads are on the "not in V1" list.
- The canonical schema (S5) is designed for the two connectors.
- A company that does not use QuickBooks and Stripe cannot use V1.
