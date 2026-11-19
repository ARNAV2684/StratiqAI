# ADR-0053 · U5, U6, U17: when projected cash "runs out"

- **Plan ID:** DEC-20 (U5, U6, U17; Map D6)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ3: projected runway "is the month in which the projected cash balance first reaches zero". Three details were open: whether zero exactly counts (U5), what happens if cash dips and later recovers (U6), and whether projected balances are floored at zero (U17).

## Decision

- **Zero exactly counts.** Projected runway is the first forecast month whose ending cash is zero or below (≤ 0).
- **The first month stands.** If cash later recovers, the first month at or below zero is still the answer. The lowest projected balance and its month are shown too.
- **No floor.** Projected balances are never floored at zero. Negative balances are shown.
- **Already out.** If Available Cash is already zero or below: "out of cash now".
- **Never within 24 months.** Show "more than 24 months", plus the lowest projected balance and its month (OQ8). No date is invented.

## Why

- OQ3 says "reaches zero". A company at exactly zero cannot pay anything.
- A company that hits zero does not get to the recovery without new money. The first month is the one the founder must act on.
- OQ8 asks for the lowest projected balance, which only makes sense without a floor. OQ12 says no cash floor in V1.

## Consequences

- The repo's `CLAUDE.md` says "the first month cash goes below zero". That wording is looser. OQ3's "reaches zero" is followed. `CLAUDE.md` should be reworded by the main session.
- Charts must handle negative balances.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 11.
