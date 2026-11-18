# Track 1 · Deterministic engine (summary)

Back to the [track notes](README.md).

Written 11 Nov 2026. Source: the five Word documents in the Drive folder "Deterministic Engine", none edited since 1 Sep 2026, checked against the POC's decision log and formulas doc. Most of the conflicts below were later settled by the owner's answers of 12 Nov; the settled rule is in the [engine rules digest](../engine-rules-digest.md).

## The five engine specs

| # | Document | Date | What it covers | Standing on 11 Nov |
|---|---|---|---|---|
| 1 | No-QBO Metric Logic and Reconciliation | 11 Aug | Stripe + bank, no QuickBooks: MRR, ARR, churn, concentration, burn, recurring cash expense, Northstar expected values | Its path (Stripe + bank only) is not being built; its 3-of-6 threshold is decided |
| 2 | QBO Financial Logic Document | 14 Aug | P&L by Month + Transaction Detail: bank-account detection, Other Expenses, 14 metrics, checks | Mostly decided. Its "interest counts in Net Burn" wording is out of date |
| 3 | POC Revenue Reconciliation Logic | 20 Aug | Stripe MRR against P&L Total Income; warn above 10% | Decided (old hard rule 11) |
| 4 | Cash-Flow Projection Logic Spec | 21 Aug | Monthly projection: P&L growth rate applied to a cash baseline; two burns; current and projected runway | In force for the POC |
| 5 | Cash Projection and Runway Rules v1.0 | 1 Sep | Daily cash ledger, cash floor, collection and payment timing, confidence, alerts | Proposed only; needs invoices and bills |

## Twelve conflicts found between the specs

1. **Runway method.** Doc 4 is monthly (cash ÷ 6-month average; project until cash ≤ 0 or 24 months). Doc 5 is daily (first day below a cash floor; days ÷ 30.4375) and needs receivables and payables.
2. **Horizon.** 24-month cap (Doc 4) against 18 months by default, 3–36 (Doc 5).
3. **Growth method.** Average month-over-month change with a ±20% cap (Doc 4) against a trend line over 6–12 months after seasonal adjustment (Doc 5).
4. **Net Burn and interest.** Doc 2 includes interest in Net Burn; a later ruling excluded it; the owner's two-burn rule of 25 Aug put it in the runway burn only.
5. **Cash Burn** had three meanings: operating outflows without financing (Doc 2), all outflows including debt, interest and owner payouts (Doc 4), and net of inflows (Doc 1).
6. **Gross Burn** had two: accrual COGS + Expenses (Docs 2 and 4) and cash operating outflows (Docs 1 and 5).
7. **Recurring expense.** By leaf expense account (Doc 2, decided) against by vendor from bank descriptions (Doc 1).
8. **Credit-card payments.** Always excluded (Doc 4) against excluded only when the underlying purchases are present (Doc 5).
9. **MRR source.** Doc 1 corrects stale subscription amounts from invoices (Atlas +$600, Delta −$500). Doc 3 and the formulas doc use subscriptions only. July MRR is $17.3K one way and $17.2K the other.
10. **"Never read Split".** Categories never come from the Split column, yet one ruling uses Split to test whether money left the business. Not a contradiction, but it must be written down.
11. **Seasonality.** Only Doc 5 models it, and it needs 24 complete months.
12. **Confidence and provenance.** Only Doc 5 requires a source ID, rule ID and confidence tier on every number.

## Open questions it raised (and where they went)

- Lift the three-files rule so invoices and bills can be used? → owner's Q1 and Q3.
- Which horizon and growth method? → Q8 and Q9.
- One name per burn basis → Q7.
- MRR from subscriptions or invoices → Q2.
- Bank-account confirmation before a memory layer exists → Q12 (kept as the one permitted correction).
- A founder-set cash floor → Q12 (not in V1).
- The April $500 refund double count → Q18 (bug; remove the extra bank row).

## Expected values the engine must reproduce

- **Northstar MRR, Aug 2025 – Jul 2026 ($K):** 2.7, 5.7, 7.5, 8.4, 11.9, 13.7, 15.2, 17.0, 18.7, 19.6, 19.1, 17.3. Only correct with invoice amounts.
- **MRR movements:** Atlas +$600 (Feb 2026); Delta −$500 (Jun 2026); Cobalt −$1,800 churn (Apr 2026); Ion −$1,800 churn (Jul 2026). Churn lands in the month after the end date.
- **Stripe payouts** each month = gross charges − fees − refunds.
- **Revenue check examples (Doc 3):** MRR $20,000 against P&L $19,000 → 5%, no warning; $18,000 → 10%, no warning; $17,500 → 12.5%, warn; $24,000 → 20%, warn.
- **Craig's** has only 4 complete months, so growth, projection and runway must show "not enough data" under the old rule. (The plan's L14 now shows runway with a lower-confidence warning instead.)
- **Doc 5** has eight acceptance scenarios with no sample data to run them; they wait for the day-by-day method after V1.

## Notes it left for the other tracks

- The schema needs invoices, bills, payroll and debt schedules before Doc 5 can work.
- Doc 5's provenance fields overlap with what V1 calls financial memory.
- The same labels (Gross Burn, Cash Burn, Net Burn) meant different things, so screen copy must use one wording per basis.
