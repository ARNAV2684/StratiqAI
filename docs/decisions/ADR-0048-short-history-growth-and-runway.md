# ADR-0048 · Growth and runway when history is under 6 months

> **Superseded in part by [ADR-0101](ADR-0101-projection-spec-2-dec.md) (Proposed, 5 Dec 2026):** under 6 complete months there is no forecast and no projected runway. Current runway under 6 months, with its warning, stands.

- **Plan ID:** S5.1.4 (L14)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5 (block S5.1.4)

## Context

L14 ([ADR-0015](ADR-0015-short-history-runway-and-duplicate-window.md)) says runway is shown under 6 months of history, with a lower-confidence warning. It does not say what to divide by, what growth rate to use, or what Best and Worst do when a 6-month window cannot exist (digest U14, U15).

## Decision

**Current runway**

- Divide Available Cash by the mean Net Cash Burn of the complete months there are (1 to 5), with a lower-confidence warning. With none: unavailable.

**Growth windows**

- A window of w months holds w − 1 month-over-month changes. Its rate is the mean of those changes.
- A change is skipped when the earlier month is zero or negative (U15).
- With fewer than 6 complete months, Base uses the full-history window.
- Best and Worst use whichever of the 3-month, 6-month and full-history windows exist.
- With fewer than 2 complete months there is no rate: growth is 0% and flagged.

**Starting values**

- The mean of the last 3 complete months, or of those there are.

**Confidence**

- Every forecast month is labelled lower confidence.

## Worked example

A company with 4 complete months (made-up numbers). Cash: 256,000.

| Month | Income | Gross Burn | Net Cash Burn |
| ----- | ------ | ---------- | ------------- |
| 1     | 10,000 | 40,000     | 30,000        |
| 2     | 12,000 | 44,000     | 32,000        |
| 3     | 12,000 | 46,200     | 34,000        |
| 4     | 15,000 | 46,200     | 32,000        |

- Income changes: +20%, 0%, +25%. Gross Burn changes: +10%, +5%, 0%.
- Full history (3 changes): revenue (20% + 0% + 25%) ÷ 3 = **15%**; cost (10% + 5% + 0%) ÷ 3 = **5%**.
- 3-month window (2 changes): revenue (0% + 25%) ÷ 2 = **12.5%**; cost (5% + 0%) ÷ 2 = **2.5%**.
- The 6-month window does not exist.

| Scenario            | Revenue growth | Cost growth |
| ------------------- | -------------- | ----------- |
| Base (full history) | 15%            | 5%          |
| Best                | 15%            | 2.5%        |
| Worst               | 12.5%          | 5%          |

- Current runway = 256,000 ÷ ((30,000 + 32,000 + 34,000 + 32,000) ÷ 4) = 256,000 ÷ 32,000 = **8.00 months**, with the warning.

## Why

- Using all the months there are is the closest thing to the 6-month rule.
- Flagging 0% is more honest than inventing a rate from one month.

## Consequences

- With 2 complete months, only full history exists, so Base, Best and Worst are equal.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 10 and 11. Window rule in full: [ADR-0054](ADR-0054-u8-u16-base-window-and-growth-basis.md).
