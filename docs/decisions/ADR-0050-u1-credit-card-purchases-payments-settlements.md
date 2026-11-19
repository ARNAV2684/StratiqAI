# ADR-0050 · U1: credit-card purchases, payments and settlements in Cash Burn

- **Plan ID:** DEC-20 (U1; Map D2)
- **Status:** Accepted by Arnav, 19 Nov 2026 (stabilization ST4). First drafted by the overnight run, which marked it provisional.
- **Date:** 19–20 Nov 2026
- **Decide by / confirmed in:** S5, before the engine (S8) is built

## Context

OQ7 leaves credit-card payments out of Cash Burn "because the purchase is already counted". That holds only when the purchases are in the books. Northstar's Brex settlements ($40,472.73) are booked straight to an expense account, with no card account and no card purchases. Map D2 asked for both cases to be shown.

## Decision

- **Purchases on a card count when made.** A transaction with a line on a credit-card account (and none on a bank account) is a card purchase, counted in Cash Burn in its month.
- **Card refunds reduce purchases.**
- **Payments into a credit-card account are left out** of every burn. The purchase was counted when it was made.
- **A settlement booked straight to an expense**, with no card account in the books, is an ordinary bank payment and counts.
- **Splitting and netting.** Each transaction's cash movement is split by the class of its non-cash lines, and netted inside a class. A Stripe deposit of sales less fees is one inflow of the net amount.

## Why

- It follows OQ7 where the purchases exist, and still counts the money where they do not. Either way each dollar spent is counted once.
- Netting inside a class counts only money that really moved.

## Consequences

- **A timing gap, stated plainly.** Cash Burn counts a card purchase in the month it is made. The bank balance falls in the month the card is paid. The two meet over time, but in any one month Cash Burn and the fall in bank cash can differ by the change in the card balance.
- So the cash bridge (opening + movement = closing) is tested on bank movements, not on Cash Burn.
- Northstar's Brex settlements count in Cash Burn.
- Rules: [`docs/engine/rules.md`](../engine/rules.md) section 4.

## Follow-ups

- **Flag for the owner:** confirm that counting card purchases when made (not when paid) is what he means by "the purchase is already counted".
