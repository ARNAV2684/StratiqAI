# ADR-0090 · AI CFO facts and tools

- **Plan ID:** S11.1 (no DEC number)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST5), aligned with the engine. The one change (Arnav, 19 Nov): names and units are exactly the engine's; see docs/ai/engine-contract.md.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S11

## Context

The AI CFO may only say numbers that come from a saved engine run. The plan names nine read-only tools but not the shape of what they return, how a company is kept apart from every other, or when data counts as stale.

## Decision

- **A fact** is one value from one run with a stable id (`run:metric:scenario:period`), a unit, a period, a scenario and a source reference.
- **Units:** money in whole cents, percentages in basis points, months with one decimal at most, counts, dates, and quoted text.
- **No arithmetic in the AI package, including differences.** A change between two months is a fact the engine saves (`<metric>.change_mom`, `<metric>.change_mom_pct`). If a difference is not a fact, the AI cannot say it.
- **Rule constants are facts.** The forecast length, the average window and the growth caps come with every tool result, so "24-month forecast" is checkable like any other number.
- **Company scope is fixed when the toolset is created.** No tool has a company argument; any argument that looks like one is rejected and reported; rows carrying another company's id make the toolset throw.
- **Custom scenario facts are refused by the tools** unless the founder's question is about the Custom scenario.
- **"What's missing" comes with every tool result,** written by fixed rules, with the facts that back any number in it.
- **A sync older than 48 hours is stale,** the same threshold as the engine (ADR-0042): two missed nightly runs.

## Why

- Stable ids let an answer cite its facts and let the chat open the exact rows.
- Whole cents and basis points avoid rounding drift and make the number checker exact.
- Saved differences keep rule 1 literal: the AI never does sums.
- Fixing the company outside the model's reach means a prompt injection cannot ask for another company's data.

## Consequences

- The engine lane must save month-over-month changes and the gap between our MRR and Stripe's figure.
- The database lane implements `RunReader` over the read APIs, through RLS ([wiring](../ai/wiring.md)).
- The stale threshold is one constant (`STALE_AFTER_HOURS`).

## Follow-ups

- Replace the hand-written fixture run with the practice company once it is on `main`.
