# Metric Source Map · Read Me

Back to the [map index](README.md).

Sheet title in the workbook: **HANDOFF  /  How to use the map**

> Start with one company. Anshuman approves financial meaning and expected values. Engineering proves source mapping and refresh.

How to use the map (steps 01–05) and the source documents it cites (S01–S10).

Where this sheet and the owner's questionnaire answers differ, the questionnaire answers win (locked decision L13).

| Reference / step | Name | Purpose |
|---|---|---|
| **01** | Agree the metric definition | Use the V1 map and sign off on open decisions. Store editable defaults, overrides, effective dates, reasons and forecast versions. Keep accounting rules fixed. |
| **02** | Verify the live inputs | Pull one QBO sandbox company and one Stripe test account. Match the UI and API on period, accounting basis, scope, currency and timing. |
| **03** | Normalize and calculate | Persist provenance and tenant, retain coverage and classification, and feed one deterministic calculation to dashboard and chat. |
| **04** | Prove the CFO drill-down | Match the P&L change to account deltas and supporting postings. Surface ambiguous allocations and stale or incomplete data. |
| **05** | Validate before pilot | Use known cases for partial periods, zero vs missing, split postings, card settlement, financing, deletes, multi-currency and repeat sync. |
| **S01** | StratiqAI Month 1 Build Plan | Scope, source design, connector work, live refresh and verification milestones. |
| **S02** | Cash Flow Projection Logic Spec | Monthly forecast, gross burn growth and runway-basis cash rules. |
| **S03** | POC Revenue Reconciliation Logic | Completed-month QBO accrual revenue versus Stripe MRR warning. |
| **S04** | StratiqAI Cash Projection and Runway Rules | Proposed daily forecast with schedules, probabilities, runway floor and confidence. |
| **S05** | StratiqAI No QBO Metric Logic and Reconciliation | Stripe lifecycle, bank-only burn and Northstar expected outputs. |
| **S06** | StratiqAI QBO Financial Logic Document | Upload-era P&L and transaction rules, reconciliation and open issues. |
| **S07** | Metrics and Decision Logic | Broader analytics, decision intelligence and scenario concepts. |
| **S08** | StratiqAI POC Non-Technical Code Guide | Described existing metrics and data structures. Confirm against repository. |
| **S09** | StratiqAI Architecture Final | Target architecture, advertised capabilities and coverage boundaries. |
| **S10** | StratiqAI Company Narrative | Continuous coverage and persistent decision context as product goals. |

Rows: 15. Source: text export of `StratiqAI_Metric_Source_Map.xlsx` taken 13 Nov 2026.
