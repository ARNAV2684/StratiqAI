# Possible duplicates

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | Possible duplicates |
| **Technical name** | Look-alike transactions |
| **ID** | `possible_duplicates` |
| **Rule** | [rules.md](../rules.md), section 8 |
| **Rules version** | 2026.11.20-1 |

## What it may read

| Canonical table | Fields |
| --- | --- |
| `qb_accounts` | `id`, `cash_flow_class` |
| `qb_ledger_lines` | `id`, `txn_id`, `account_id`, `txn_date`, `amount_cents`, `counterparty_id`, `is_opening_balance`, `currency`, `deleted_at` |

Reading any other field makes the engine stop with an error. The fields are described in [canonical-shapes.md](../../data/canonical-shapes.md).

## Edge cases

- Same counterparty, same amount, different transactions, at most 10 days apart (L14).
- Flagged and still counted. The notice changes no number (ADR-0056).
- Different amounts are never flagged.

## The test it must pass

answer key: possible_duplicate_pairs; Northstar Apple and SaaS North
