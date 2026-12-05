# Money in by customer

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Money in by customer |
| **Technical name** | Cash Revenue by customer (QuickBooks) |
| **ID** | `cash_revenue_by_customer` |
| **Rule** | [rules.md](../rules.md), section 21 |
| **Rules version** | 2026.12.06-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_ledger_lines` | `id`, `counterparty_id` |
| `counterparties` | `id`, `kind`, `name` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Each transaction's money in (its Cash Revenue, worked out in Cash Burn's pass) is filed under the customer the transaction names; the lowest customer ID when it names several.
- Money in with no customer named (a vendor refund, bank interest, an unnamed deposit) is filed as "no customer".
- The customers add up exactly to cash_revenue each month; zero rows are not saved.
- The yearly total adds up the latest 12 complete months (fewer with a shorter history); cash_revenue_12m_months says how many.

## The test it must pass

answer key: cash_revenue_by_customer:<customer ID or none> (every month), cash_revenue_by_customer_12m:<customer ID or none> and cash_revenue_12m_months (as-of)
