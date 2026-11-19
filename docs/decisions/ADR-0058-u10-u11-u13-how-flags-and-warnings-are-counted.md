# ADR-0058 · U10, U11, U13: how flags and warnings are counted

- **Plan ID:** DEC-20 (U10, U11, U13)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

Three places where the owner asks for a flag but not how many:

- **U10.** OQ9: "Any month where the raw rate exceeds the cap is flagged." One rate is compared with two caps (20% then 10%), so a raw rate of 15% is fine for months 1–12 and capped for 13–24.
- **U11.** OQ3: the confidence label says "whether financing is in the baseline". Cash Burn includes loan payments, so a one-off repayment in the last 3 months is carried forward.
- **U13.** OQ10 and OR11 say one warning. Northstar trips the revenue check four months running.

## Decision

**U10 · The cap flag**

- The cap is checked for each forecast month.
- Each month records the raw rate, the cap and capped yes/no, for revenue and for cost separately.
- The Action required list gets one Medium item per run, naming the months.

**U11 · Financing in the baseline**

- The confidence label says whether the starting values include financing payments, and how much per month.
- Nothing is removed from the baseline.

**U13 · "Warn once"**

- One open item for the revenue check, listing every month that trips it. Not one item per month.

## Why

- Per-month records give the screen what OQ9 asks for ("the raw rate and the cap shown"). One list item keeps the list readable.
- OQ3 wants everything that leaves the bank in runway. Removing loan payments would overstate runway. Saying so is the honest middle.
- Four items for one cause (an annual plan booked in one month) is noise. The daily email also must not repeat itself (OQ6).

## Consequences

- An item's text changes as months are added. It stays one item, so a dismissal with a reason covers it.
- A newly tripped month on a dismissed item needs a rule in S13: suggested, reopen it.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) sections 11 and 12. Catalogue: [ADR-0059](ADR-0059-fixed-checks-priorities-thresholds.md).
