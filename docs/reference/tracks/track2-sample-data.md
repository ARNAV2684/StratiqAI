# Track 2 · Sample data (summary)

Back to the [track notes](README.md).

Written 11 Nov 2026. Source: the Drive folder "Sample Data" (19 files, unchanged since 21 Aug 2026). Every figure was recomputed from the raw files. The owner's rulings on the Northstar oddities are in his answer to Q18 and are noted beside each problem below.

## The two sample companies

- **Craig's Design and Landscaping Services.** QuickBooks' own demo company. Nine genuine report exports (Balance Sheet, P&L by Month, P&L by Customer, Transaction Detail by Account, A/R and A/P aging, and three detail reports). No Stripe. Only 4 complete months (Mar–Jun 2026).
- **Northstar Metrics.** A made-up SaaS company, Aug 2025 – Jul 2026. Two QuickBooks-style files (P&L by Month, Transaction Detail, 687 rows), a Mercury CSV (159 rows), a Chase CSV (30 rows), four Stripe CSVs (4 products, 12 subscriptions, 83 invoices, 84 payments), a reconciliation workbook (the answer key) and a README. No Balance Sheet.

## How the files are shaped

- **QuickBooks reports:** rows 1–3 are company, report name and period; headers on row 5; data from row 6; a footer with basis and export time. Account hierarchy is shown only by cell indent and "Total for X" rows. Totals are Excel formulas. Dates are text (MM/DD/YYYY). A parent account can carry its own amount as well as children.
- **A blank "Split" means a multi-line transaction**, not a one-sided transfer. Example: Craig's $200 to Savings sits inside the 4 Jul $868.15 multi-line deposit.
- **Mercury:** 22 columns, dates MM-DD-YYYY, signed amounts, no running balance. **Chase:** 7 columns, newest first, with a running balance. **Stripe:** dollars with two decimals and UTC text timestamps (the live API uses cents and Unix time).

## What checks out

- Craig's is internally sound: the Balance Sheet balances, P&L equals Balance Sheet net income, aging equals A/R ($5,281.52) and A/P ($1,602.67), and Transaction Detail ties to every account.
- Northstar's Stripe data is fully linked (subscription → invoice → payment → product). Fees are exactly 3.4% + $0.30 on all 82 successful charges. Each month's gross − fees − refunds equals the Mercury payout (12 of 12). Totals: gross $158,000, fees $5,396.90, payouts $152,103.10. Stripe invoice totals equal QuickBooks income every month.
- The answer key's MRR bridge (previous + new + expansion − contraction − churn = active) holds for all 12 months.

## Known data problems (keep this list)

| # | Problem | Specifics | Owner's ruling (Q18) |
|---|---|---|---|
| 1 | **Broken QuickBooks amounts** | About 60 Amount cells in Northstar's Transaction Detail disagree with the running Balance, all in bold: 5 in Mercury, 2 in Chase, 25 in A/R, 27 in Subscription Revenue (one Keystone invoice shows −$289,806.96), plus one blank row (Sep LedgerWorks $1,200). Summing the Amount column gives nonsense (Mercury −$396,695; Revenue $25,593). The Balance column is intact, and amounts rebuilt from balance changes tie to the P&L for 16 accounts × 12 months. The 2 Nov audit had found only 7 | Bug. Regenerate the file |
| 2 | **Double-paid purchases** | Apple $8,200 paid from both Mercury and Chase on 25 Mar (Equipment shows $16,400). SaaS North $12,000 paid from Mercury on 7 May and from Chase on 16 May (May Marketing $28,750) | Keep on purpose as the test of "look-alikes are counted, never removed" |
| 3 | **SaaS North payments are 9 days apart** | 7 May and 16 May. The owner's 7-day look-alike rule would not flag them, although he says they are flagged. The plan widens the window to 10 days (L14) | Flag and still count |
| 4 | **Possible duplicates that are not** | Cooley LLP $18,000 + $9,000 (Sep) and Vantage Insurance $5,400 + $3,150 (Jan) | Separate real bills. Amounts differ, so the look-alike rule does not flag them |
| 5 | **Failed $3,500 payment counted as expense** | A Mercury vendor payment with status Failed ("Insufficient beneficiary details") still carries −$3,500 and is in July contractor expense ($27,925). It was retried on 5 Jul | Bug. Remove it. Expected cash becomes −$225,816 instead of −$229,316 |
| 6 | **$500 refund taken twice** | The April Stripe payout is already net of Delta's $500 partial refund (18 Apr), and Mercury has a separate −$500 row ("STRIPE REFUND DELTA COMMERCE"). Cash is understated by $500 | Bug. Remove the extra bank row |
| 7 | **Cash below zero from March 2026** | Combined Mercury + Chase cash: Aug $331.9K → Feb $48.4K → Mar −$7.0K → Jul −$225.8K (−$225,816.13 without the failed payment; −$229,316.13 with it). $375K raised against a net loss of about $634K | Keep as the "out of cash" test; add a healthy company |
| 8 | **One-sided $25,000 transfer** | Chase receives $25,000 "from Operating Reserve" on 28 Jul with no matching debit anywhere | Bug. Add the matching side |
| 9 | **Annual plan booked in one month** | Lumen Education's $14,400 annual plan is all September 2025 income. Sep income $18,900 against MRR $5,700 (232%); the 10% revenue warning fires Sep–Dec | Keep as the test of the revenue warning (Q10) |
| 10 | **Stale subscription amounts** | Atlas shows $1,800 (invoiced $2,400 since Feb); Delta shows $1,800 (invoiced $1,300 since Jun). Subscription-only MRR is wrong from Feb 2026: 14.6, 16.4, 18.1, 19.0, 19.0, 17.2K for Feb–Jul against the expected 15.2, 17.0, 18.7, 19.6, 19.1, 17.3K | MRR from invoice lines (Q2) |
| 11 | **Everything in Stripe is test mode** | All 84 payments are `Mode = Test` with the 4242 test card. A filter that drops test-mode records drops the whole set | Fine for test data; add a "test company" setting |
| 12 | **Craig's Transaction Detail is 3 days out** | Exported on a different day; dates are exactly +3 days against every other Craig's report (99 of 99 matches). June/July buckets differ by up to about $900 a line (Design income June: $2,250 in P&L, $1,312.50 in Transaction Detail) | Re-export all reports on one day |

Smaller oddities:

- **Stripe:** the failed payment row (Harbor, 1 May, recovered 9 May) has an empty `id`. Lumen's current period reads 1 Jul 2026 – 15 Sep 2026, which is impossible for an annual plan. Every payment is described as "Subscription creation". There is no customers, payouts or balance-transactions file.
- **Northstar books:** "Stripe Clearing" is referenced 166 times but has no account section. The 12 payout deposits are booked against A/R, so A/R is credited twice. Split names do not match section names (for example "Payroll Expenses:Wages" against "Payroll"). Brex card settlements ($40,472.73 over 6 payments) are booked straight to Software with no card detail.
- **Craig's:** $79.28 of supplier purchases are coded to an income account. "Miscellaneous" Other Expenses of $2,916 are three ordinary vendor bills (including a $2,000 insurance bill), not "Opening Balance" entries as the 2 Nov audit said. Opening balances arrive as journal entries into Opening Balance Equity and must not count as income, expense or financing.
- **Paperwork:** the README and workbook never mention the Chase file, the negative cash, the duplicates or the $25K transfer. The workbook says MRR uses subscription amounts, which cannot produce its own MRR column.
- A good test already in the data: a real transfer pair, Mercury +$1,000 / Chase −$1,000 on 11 Jun, reversed on 12 Jun.

## What is missing for V1

- No company pairs genuine QuickBooks with genuine Stripe, which is exactly what V1 connects.
- No record IDs, edit times or second snapshot, so sync duplicates, edits, deletes and refresh cannot be tested.
- No Stripe customers, payouts, balance transactions, disputes, or voided and open invoices.
- USD only; accrual only; no healthy company for runway; no data for the day-by-day forecast scenarios.

## Join keys worth keeping

Stripe invoice number ↔ QuickBooks invoice Num (`NS-012-0001`); Stripe charge ID ↔ QuickBooks payment Num (`ch_NS0000006`); Stripe payout ID ↔ bank Reference (`po_NS…`).
