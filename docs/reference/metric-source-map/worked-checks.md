# Metric Source Map · Worked Checks

Back to the [map index](README.md).

Sheet title in the workbook: **WORKED CHECKS  /  Illustrative test cases**

> Inputs and expected answers are synthetic. Add a QBO sandbox and a Stripe test account before customer release.

13 synthetic test cases. The Calculated and Result columns are spreadsheet formulas in the workbook and are shown here as written. Worked by hand, every Calculated value equals the Expected value, so every row is PASS.

Where this sheet and the owner's questionnaire answers differ, the questionnaire answers win (locked decision L13).

| Metric / test | Input A | Input B | Calculation | Calculated | Expected | Result | Interpretation |
|---|---|---|---|---|---|---|---|
| **Accrual gross burn** | 30000 | 45000 | COGS + OpEx | `=B5+C5` | 75000 | `=IF(ABS(E5-F5)<0.000001,"PASS","CHECK")` | Accrual costs can include bills that have not been paid. |
| **Operating net burn** | 80000 | 50000 | Outflows − inflows | `=B6-C6` | 30000 | `=IF(ABS(E6-F6)<0.000001,"PASS","CHECK")` | Positive means cash is consumed. |
| **Runway-basis burn example** | 30000 | 10000 | Operating burn + debt payment | `=B7+C7` | 40000 | `=IF(ABS(E7-F7)<0.000001,"PASS","CHECK")` | S02 illustration. D1 decides the released rule. |
| **Current runway with debt** | 240000 | 40000 | Cash ÷ avg burn | `=B8/C8` | 6 | `=IF(ABS(E8-F8)<0.000001,"PASS","CHECK")` | Assume six complete months average $40,000. |
| **Current runway without debt** | 240000 | 30000 | Cash ÷ avg burn | `=B9/C9` | 8 | `=IF(ABS(E9-F9)<0.000001,"PASS","CHECK")` | Assume six complete months average $30,000. |
| **Annual subscription MRR** | 12000 | 12 | Annual amount ÷ 12 | `=B10/C10` | 1000 | `=IF(ABS(E10-F10)<0.000001,"PASS","CHECK")` | One annual subscription at quantity 1. |
| **ARR** | 1000 | 12 | MRR × 12 | `=B11*C11` | 12000 | `=IF(ABS(E11-F11)<0.000001,"PASS","CHECK")` | Same currency and date. |
| **MRR variance at boundary** | 18000 | 20000 | Absolute gap ÷ MRR | `=ABS(B12-C12)/C12` | 0.1 | `=IF(ABS(E12-F12)<0.000001,"PASS","CHECK")` | No warning at exactly 10%. |
| **MRR variance above boundary** | 17500 | 20000 | Absolute gap ÷ MRR | `=ABS(B13-C13)/C13` | 0.125 | `=IF(ABS(E13-F13)<0.000001,"PASS","CHECK")` | Warn above 10%. |
| **S&M increase** | 34000 | 20000 | October − September | `=B14-C14` | 14000 | `=IF(ABS(E14-F14)<0.000001,"PASS","CHECK")` | Find $10,000 event + $4,000 additional ads in ledger. |
| **Cash balance bridge** | 240000 | -40000 | Opening + net movement | `=B15+C15` | 200000 | `=IF(ABS(E15-F15)<0.000001,"PASS","CHECK")` | Financing inflows would appear in actual net movement if present. |
| **Financing receipt example** | 200000 | 50000 | Cash before funding + funds received | `=B16+C16` | 250000 | `=IF(ABS(E16-F16)<0.000001,"PASS","CHECK")` | Operating burn is unchanged. |
| **Stripe net collection example** | 10000 | 500 | Gross − one refund; fees assumed zero | `=B17-C17` | 9500 | `=IF(ABS(E17-F17)<0.000001,"PASS","CHECK")` | Record the refund once. Payout timing may differ. |

Rows: 13. Source: text export of `StratiqAI_Metric_Source_Map.xlsx` taken 13 Nov 2026.
