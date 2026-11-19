# ADR-0044 · D8: account mapping

- **Plan ID:** S5.1.2 (Map D8)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.2)

## Context

Map D8: "Each company maintains its own chart. R&D, S&M and G&A may be account parents, classes, or absent." Its proposal: "Preserve QBO groups and allow approved mappings. Show unallocated spend where data is insufficient." The engine also needs to know, for each account, how its cash movements count in the four burns (OQ7).

## Decision

- V1 keeps the founder's own QuickBooks accounts as the categories. There is no R&D / S&M / G&A mapping layer.
- The parent/child structure is preserved. Parent and child totals are never added together.
- Each account gets one cash-flow class: `cash`, `card`, `financing`, `setup` or `operating`. The class comes from the account's QuickBooks type and sub-type by fixed rules written in `docs/data/canonical-shapes.md`.
- Uncategorised spending is shown as its own category. It is always included in totals (OR7).
- An approved-mappings layer is the first addition after V1.

## Why

- Founders recognise their own account names ("feels like home", L9).
- A category comes from the account a line sits in, never from its description (OR6). Fixed rules on type and sub-type keep that testable.
- A mapping layer needs approval screens and an audit trail. That is too much for V1.

## Consequences

- Driver drill-down ranks changes by the founder's accounts and vendors ([ADR-0047](ADR-0047-map-only-metrics-in-or-out.md)).
- Two companies' categories cannot be compared in V1.
- A wrongly typed account in QuickBooks gets the wrong class. The founder fixes it in QuickBooks; "a bank account to confirm" covers the cash case (OQ12).
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 3 and 4.

## Follow-ups

- Owner to confirm that no standard categories are needed for V1.
