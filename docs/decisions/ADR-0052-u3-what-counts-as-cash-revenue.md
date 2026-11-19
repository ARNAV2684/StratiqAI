# ADR-0052 · U3: what counts as Cash Revenue

- **Plan ID:** DEC-20 (U3; Map D1)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ7: Cash Revenue is "money in, excluding transfers and financing inflows". By that wording, bank interest received and refunds from vendors count. Map D1 asked to "confirm treatment of noncustomer nonfinancing inflows". Nobody answered.

## Decision

- Cash Revenue = operating cash inflows: money into the bank accounts whose other side is an operating account.
- Non-customer money in counts: bank interest received, and vendor refunds paid into the bank.
- Financing inflows (loans, investor money) and transfers between the company's own accounts do not count.
- Setup entries do not count.

## Why

- It follows OQ7 as worded. The owner listed two exclusions and no others.
- Net Cash Burn exists to say how fast cash runs out. Any real money in slows that, whoever paid it.

## Consequences

- Cash Revenue can be a little higher than customer receipts. It is a cash figure, not a sales figure. Sales are the P&L Income and MRR.
- A vendor refund raises Cash Revenue; it does not lower Cash Burn. (A refund onto a card lowers card purchases, [ADR-0050](ADR-0050-u1-credit-card-purchases-payments-settlements.md).)
- A Stripe deposit of sales less fees is one inflow of the net amount.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 4.

## Follow-ups

- Owner to confirm that interest received and vendor refunds belong in Cash Revenue.
