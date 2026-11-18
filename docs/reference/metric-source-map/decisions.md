# Metric Source Map · Decisions

Back to the [map index](README.md).

Sheet title in the workbook: **DECISIONS  /  Founder and engineering sign-off**

> The source files differ on these rules. Confirm the selection before the affected metric ships.

Nine decisions (D1–D9) the map left open. On 14 Nov 2026 the questionnaire answers closed D1, D3 and D6, settled D2's card-payment treatment and replaced D7 with the sandbox test (locked decision L13). D4, D5, D8 and D9 are still open (DEC-20). See the [engine rules digest](../engine-rules-digest.md).

Where this sheet and the owner's questionnaire answers differ, the questionnaire answers win (locked decision L13).

| ID | Decision | What the sources say | Proposed resolution / test | Owner | Affected area |
|---|---|---|---|---|---|
| **D1** | Historical burn and cash revenue | S02 includes financing outflows in runway-basis cash burn and excludes funding receipts. S06 table excludes financing both ways, while §5 includes some nonoperating outflows. S05 calls cash burn net operating burn. | Use distinct operating and runway measures. Sign off capex, debt principal, interest, distributions, refunds and noncustomer receipts. Keep actual cash movement separate. | Founder + engineer | Runway and CFO chat |
| **D2** | Credit card settlements | S02 excludes settlements on assumption purchases are captured. S04 makes exclusion conditional. | Define cash timing and expense analysis separately. Show examples with only a settlement and with both purchases and settlement. Verify cash roll-forward. | Founder + engineer | Cash and burn |
| **D3** | Other Expenses | S06 says exclude from accrual gross burn, yet §5 allows operating reclassification. | Use standard P&L baseline unless explicitly approved; document any adjustment and tie the bridge to QBO. | Founder | Gross burn |
| **D4** | Dates, balances and sufficiency | S06 cash-out uses today. S08 describes a selectable anchor and a today estimate. S06 validation language on negative balances conflicts with S08 cash-account detection. | Approve cash anchor, runway days convention and stale threshold. Validate real negatives, as-of dates and missing versus zero periods. | Founder + engineer | Cash and runway |
| **D5** | Stripe MRR and churn policy | S05 provides a snapshot and synthetic workaround; real multi-item billing needs historical evidence and stable joins. | Approve statuses, cancellation timing, discounts, recurring usage/tiered support, currency and interval behavior. Fix Northstar $500 refund issue for payout tests. | Founder + engineer | MRR, ARR and churn |
| **D6** | Forecast version | S02 monthly trend POC; S08 scenario code describes fractional depletion; S04 daily forecast uses first date below configurable floor. | Select one release calculation and default assumptions. Version rules and inputs. Keep advanced daily modeling scoped separately. | Founder | Forecast and memory |
| **D7** | Permissions and rollout | S08 describes company scoping and role guards. S09 calls broader infrastructure in development. | Verify tenant isolation, source access, token storage and audit logging before customer data. CTO reviews evidence. | Engineer + CTO | Pilot gate |
| **D8** | Account mapping | Each company maintains its own chart. R&D, S&M and G&A may be account parents, classes, or absent. | Preserve QBO groups and allow approved mappings. Show unallocated spend where data is insufficient. | Founder + engineer | Chat drill-down |
| **D9** | API equivalence | Transaction Detail by Account and General Ledger are views with different shapes. API fields and filters require sandbox confirmation. | For the same company/date/basis/currency, match P&L totals, cash account balances and transaction classifications. Add Q5 only for demonstrated gaps. | Engineer | Source mapping gate |

Rows: 9. Source: text export of `StratiqAI_Metric_Source_Map.xlsx` taken 13 Nov 2026.
