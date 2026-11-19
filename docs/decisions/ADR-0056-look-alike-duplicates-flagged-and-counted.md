# ADR-0056 · Look-alike duplicates are flagged and still counted

- **Plan ID:** S7.4.3 (L14, OQ6)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S7 (block S7.4.3), before the engine (S8) is built

> **This is the decision most in need of Arnav's confirmation.** The other reading changes numbers.

## Context

The sources do not say the same thing:

- Plan block S7.4.3 says look-alikes are "counted once and flagged".
- The owner's answer OQ6 says they are "counted and never removed", and the notice "changes no number".
- His Q18 ruling keeps Northstar's double payments in cash on purpose (Apple $8,200 and SaaS North $12,000 are "flagged and still counted").
- Locked rule L14 itself only sets the 10-day window.

"Counted once" can be read two ways: leave the second look-alike out of the sums, or count each transaction exactly once.

## Decision

- Read "counted once" as: **each transaction is counted exactly once. It is never dropped, and never doubled by a sync.**
- Both look-alikes stay in every sum. The notice changes no number.
- The flag carries the amount, so the screen can say what the figure would be if it is a true double.

**Definition of a look-alike**

- Same counterparty, same signed amount, different transaction IDs, dates at most 10 days apart.
- Checked on bank transactions and card transactions that have a counterparty.
- Each later transaction is paired with the nearest earlier one.
- Exact sync doubles are a separate case. They are matched by source ID upstream and stored once (OQ6).

## Why

- The bank balance already reflects both payments. Dropping one from burn would make burn disagree with cash.
- Two equal payments to one vendor are often both real (rent, a monthly tool). Only the founder knows.
- It follows OQ6 and OQ18 as worded.

## Consequences

- A true double payment raises burn until the founder fixes it in QuickBooks. The Medium "possible duplicate" item is how they find out.
- Tests: Apple $8,200 (same day) and SaaS North $12,000 (9 days apart) are flagged and counted. Cooley and Vantage are not flagged, because the amounts differ.
- If Arnav picks the other reading (leave the second one out of the sums), burn, runway and the golden numbers all change, and burn no longer ties to the bank.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 8.

## Follow-ups

- Arnav to confirm this reading. If confirmed, reword S7.4.3 to "flagged and still counted".
