# AI and cloud spend

Back to the [metric index](README.md). Generated from [`docs/data/metric-map.yaml`](../../data/metric-map.yaml) by `pnpm docs:metrics`; edit the map, not this page.

| | |
| --- | --- |
| **Plain-English name** | AI and cloud spend |
| **Technical name** | Vendor group view (ADR-0047) |
| **ID** | `ai_cloud_spend` |
| **Rule** | [rules.md](../rules.md), section 17 |
| **Rules version** | 2026.11.29-1 |

## What it may read

It reads no rows itself. It is calculated from: [Spending by vendor](expenses_by_vendor.md).

## Edge cases

- A vendor is in the group by its name, as whole words, from the list in rules.md section 17; AI wins when a name matches both.
- A view only; the spend stays in Gross Burn and every burn. Cost of revenue is ADR-0044's, after V1.
- The month's total is zero when there is no AI or cloud vendor.

## The test it must pass

answer key: ai_spend:*, cloud_spend:*, ai_cloud_spend_total; planted vendors in src/facts.test.ts
