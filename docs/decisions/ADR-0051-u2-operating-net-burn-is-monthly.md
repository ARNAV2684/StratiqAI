# ADR-0051 · U2: Operating Net Burn is monthly

- **Plan ID:** DEC-20 (U2)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ7 defines Operating Net Burn ("operating cash outflows minus operating cash inflows, with all financing left out") and gives no period. The map makes the card a trailing 30-day figure. The 6-month average and the forecast are in calendar months.

## Decision

- Operating Net Burn is a calendar-month figure.
- The dashboard card shows the latest complete month.
- There is no 30-day window in V1.

## Why

- Every other burn, the average and the forecast are monthly. One period everywhere means the numbers can be compared.
- A trailing 30-day window needs an anchor date and moves every day, which makes it hard to tie to the books.
- "Full calendar months only" is locked (OQ12).

## Consequences

- The card does not change during the month. It changes when a month completes.
- Months where more came in than went out keep their real, negative figure (OR5).
- The 30-day burn window is on the "out of V1" list ([ADR-0047](ADR-0047-map-only-metrics-in-or-out.md)).
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 4.
