# Cash Burn

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Cash Burn |
| **Technical name** | Gross cash outflow |
| **ID** | `cash_burn` |
| **Rule** | [rules.md](../rules.md), section 4 |
| **Rules version** | 2026.12.05-2 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `cash_flow_class`, `classification` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- All money out, including loan principal, interest and owner distributions.
- Card purchases count when made; paying the card does not (ADR-0050).
- Transfers between own accounts count as nothing.
- A transaction's lines are netted inside one class, so a deposit of sales less fees is one inflow.
- Setup entries count as nothing.
- Buying equipment or another fixed asset counts, as investing money (ADR-0102).

## The test it must pass

answer key: cash_burn, operating_cash_outflows, financing_outflows, investing_outflows, card_payments
