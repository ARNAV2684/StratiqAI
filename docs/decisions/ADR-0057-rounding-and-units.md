# ADR-0057 · Rounding and units

- **Plan ID:** DEC-20 (engine ground rules)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

The questionnaire and the map give formulas but no rounding rule and no units. Two programs that round differently give different numbers, and "if a number cannot be traced, it does not ship" (OQ21). The engine and the independent answer key must agree to the cent.

## Decision

- **Money** is integer cents everywhere. No floating-point money.
- **Divisions** round half away from zero (2.5 → 3, −2.5 → −3).
- **Growth rates** are stored in parts per million: 20% = 200,000 ppm.
- **Shares** (churn, concentration, variance) are stored in basis points: 10% = 1,000 bp.
- **Runway** is stored as months × 100, rounded down. It is the one exception to the rounding rule, so runway is never overstated.
- **The revenue check** compares exactly: warn when gap × 10 > MRR. It is not done on a rounded percentage.
- The engine uses whole-number arithmetic for all of these, so results are identical on every machine.

## Why

- Whole numbers have one answer. Floating-point results can differ between machines and languages.
- Half away from zero is the rule most people learned at school and treats gains and losses the same way.
- Rounding runway down errs on the safe side for a founder.
- An exact comparison means 10% precisely gives no warning, as the map's worked check requires (18,000 against 20,000).

## Consequences

- Screens format these units for display. They never recalculate.
- A displayed percentage can look equal to a threshold while the exact check says otherwise. The exact check is the rule.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 1 and 12.
