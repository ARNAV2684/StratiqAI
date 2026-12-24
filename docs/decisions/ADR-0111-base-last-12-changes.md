# ADR-0111 · Base grows at the average of the last 12 monthly changes

- **Status:** Proposed. Arnav gave the go for the build on 24 Dec 2026 (chunk C of the app review: "Base uses the last 12 changes"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 24 Dec 2026
- **Supersedes in part:** [ADR-0101](ADR-0101-projection-spec-2-dec.md) (Base's window only). Its caps (D1), starting values (D2), Stripe rule (D3) and the 6-month minimum stand.
- **Rules version:** `2026.12.24-1`

## Context

Since 5 Dec 2026 Base has grown at the average change over a company's whole history. For a company that grew fast early and has slowed since, that reads the early months as today's pace. The practice company showed it: Base grew revenue 18.40% a month and never ran out, while its real revenue was close to flat. Anshuman's app review of 23 Dec 2026 (items 02 and 03) and version 2 of his Cash-Flow Projection Logic Spec ask for the last 12 monthly changes instead.

## Decision

- **Base is the mean of the last 12 month-over-month changes** (so 13 complete months), for Income and for Gross Burn separately.
- **With fewer than 13 complete months**, every change is used. Under 6 complete months there is still no forecast.
- **A skipped change still counts as one of the 12.** A change whose earlier month is zero or below has no rate. The window is not stretched back to replace it, so an old month can't come back in.
- **The number of changes is saved** (`growth_base_changes`), so the screens can say "the last 12 months" or "your 8 months of history" without working it out.
- **Worst and Best are unchanged.** The 3-month, 6-month and full-history windows are still saved, for information.

## Results on the practice company

As of 19 Nov 2026, with 24 complete months:

| Case                         | Before (`2026.12.23-1`)            | After (`2026.12.24-1`)                    |
| ---------------------------- | ---------------------------------- | ----------------------------------------- |
| Base                         | cash-flow positive by October 2027 | **runs out October 2027**, 12 months away |
| Best                         | cash-flow positive by April 2027   | cash-flow positive by September 2027      |
| Worst                        | runs out May 2027                  | runs out May 2027                         |
| Base growth, revenue / costs | 18.40% / 4.14% a month             | 4.60% / 0.72% a month                     |
| Runway at today's burn       | 9.79 months                        | 9.79 months                               |

Best moves although its rule doesn't: when no month of the last 6 beats Base, Best takes Base's rate, and Base's rate changed.

## Consequences

- New runs carry `2026.12.24-1`. Saved runs keep their numbers, and the screens still explain them as "your whole history".
- The practice tour, the public website's home page, Nova's sample answers and the track record move with the practice company. The track record replays past months with the rule in force today.
- The demo film shows the old wording and the old dates.
