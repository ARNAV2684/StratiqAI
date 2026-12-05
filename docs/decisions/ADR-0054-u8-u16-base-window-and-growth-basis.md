# ADR-0054 · U8, U16: which window Base uses, and what growth is measured on

> **Superseded in part by [ADR-0101](ADR-0101-projection-spec-2-dec.md) (Proposed, 5 Dec 2026):** Base uses the full-history window. Worst and Best were already replaced on 4 Dec (rules.md section 11). What growth is measured on stands.

- **Plan ID:** DEC-20 (U8, U16)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ13 says Base uses "the Q9 method", and OQ9 names no window. Best and Worst use "three windows (last 3 months, last 6 months, full history)". The input is called "expense growth" in OQ12, "burn growth" in OQ9, and the map measures it on accrual Gross Burn yet applies it to Cash Burn.

## Decision

**Windows**

- A window of w months is the w latest complete months. It holds w − 1 month-over-month changes. Its rate is the mean of those changes.
- Three windows: 3 months, 6 months, full history.

**Scenarios**

- **Base** uses the 6-month window, for revenue and for cost.
- **Best** takes the highest revenue rate and the lowest cost rate of the available windows.
- **Worst** takes the opposite: the lowest revenue rate and the highest cost rate.
- The two picks may come from different windows.
- The caps apply after the pick (OQ9).

**What growth is measured on**

- Revenue growth is measured on P&L Income. Cost growth is measured on accrual Gross Burn.
- They are applied to Cash Revenue and Cash Burn (Map FL "Projected cash receipts").

**Names**

- On screen: "expense growth". In the engine: "cost growth". They are the same thing.

**Saying where Best and Worst come from** _(added by Arnav on 19 Nov 2026)_

- The windows rule stays as L13 locks it.
- Each scenario records which window gave its revenue rate and its cost rate.
- When Best's or Worst's rate comes from the full-history window, the screen and the AI CFO say so in plain English. For example: "Best assumes your early growth pace continues: revenue +18.4% a month." A young company's full history can be inflated by growing from very few customers, and the founder should see that.
- The caps still apply after the pick.

## Why

- The 6-month window is the same months current runway uses (OQ12 locks it). The two runways then differ only because of growth, which is the "useful signal" OQ3 wants.
- Base is one of the candidates Best and Worst choose from, so Base always sits between them.
- Accrual figures are smoother than cash, so they give a steadier rate. The cash baseline keeps loan payments and owner payouts in the forecast, as OQ3 requires.

## Consequences

- Loan payments in the baseline grow at the cost rate, although they are usually fixed. The confidence label says when financing is in the starting values ([ADR-0058](ADR-0058-u10-u11-u13-how-flags-and-warnings-are-counted.md)).
- With fewer than 6 complete months, Base uses full history ([ADR-0048](ADR-0048-short-history-growth-and-runway.md)).
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 11.
