# Our QuickBooks ledger against the owner's export (S7.5.3)

Back to the [docs index](../README.md) · the plan: [S0.5.4 spike](../decisions/spikes/S0.5.2-and-S0.5.4-quickbooks.md) (the owner's Q5 condition) · how we read QuickBooks: [runbook](../runbooks/quickbooks.md) · the cleaned rows: [canonical shapes](canonical-shapes.md)

The owner's condition (his Q5): the ledger we read from QuickBooks must reproduce his export, with **running balances, full history and totals**. This page compares the two.

## What was compared

- **The owner's export:** QuickBooks' own demo company, Craig's Design and Landscaping Services. The export is "Transaction Detail by Account", all dates, accrual basis, exported 30 Jul 2026, from the Drive sample data (`Sample Data/Quickbooks Online_Official_Sample Company Reports/`). It holds 52 accounts and 335 lines, from 18 Feb to 29 Jul 2026. The file is consistent with itself: every running balance and every account total adds up.
- **What StratiqAI read:** Intuit's sandbox company is the same demo company. Sandbox Co (a test company) is connected to it by sign-in, read through the live first load (25 months), and cleaned into `qb_ledger_lines`. Read 29 Nov 2026.
- **Intuit's sandbox moves the demo company's dates forward every day.** Every line in our copy is exactly **122 days** later than in the export (18 Feb → 20 Jun, 29 Jul → 28 Nov). So lines are matched per account by their type and amount, and the shift is checked to be the same for every line. Matching on calendar dates would show false gaps.

## The result (29 Nov 2026)

| The owner's Q5 condition                                | Result                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Totals:** each account's closing balance              | **All 46 accounts with money match to the cent**, among them Checking $1,201.00, Savings $800.00, A/R $5,281.52, A/P $1,602.67, Undeposited Funds $2,062.52, Inventory Asset $596.25, Mastercard $157.72, Opening Balance Equity −$9,337.50, Notes Payable $25,000, Loan Payable $4,000                                                                                               |
| **Full history:** every line                            | **All 335 lines accounted for:** 326 ledger lines matching the export's line for line (type and amount, every account), plus 9 lines that move no money, counted apart (below)                                                                                                                                                                                                        |
| **Running balances**                                    | **Match.** Ours are QuickBooks' own running balance on each line, and each one equals the previous plus the line's amount. Every account ends on the export's balance. On 15 accounts, lines on the same day come in a different order (the export orders them one way, Intuit's API another), so the balance after each such line differs mid-day while the end of every day matches |
| **Against QuickBooks' own reports** (the tie-out, S7.5) | **158 checks over 25 months, 0 gaps:** each month's income, cost of goods sold, expenses, other income, other expenses and net income, and each bank's month-end balance                                                                                                                                                                                                              |

**The condition is met.**

### The 9 lines that move no money

| Lines | What they are                                                                                                                                                                                   | How we treat them                                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 8     | "Inventory Adjust" lines with no amount, 4 in Inventory Asset and 4 in Opening Balance Equity: they change how many items are held, not how much money                                          | Counted apart as quantity-only lines; the sync records the count                                                               |
| 1     | A $0 "Payment" that QuickBooks creates "to link credits to charges". The export files it under an account named "--"; Intuit's report calls the section "Not Specified" and gives it no account | Counted apart as a no-account line when its amount is $0. A line with money and no account is still reported as not understood |

## What this check found and fixed

1. **The first load read only one month** (lesson E30). The window was cut at QuickBooks' `CompanyStartDate`, which Intuit set to the day the sandbox company opened (29 Nov 2026), though its books go back months. The first run held 142 lines from November only, while the closing balances still matched (the earlier history arrived as carried-in balances). Fixed: the first load always reads the current month and the 24 before it. After the re-read: 326 lines over the full history.
2. **The $0 "Not Specified" line** was counted as a row we didn't understand (one cleaning problem). Fixed as above.

## Running it again

- `pnpm qb:sandbox-check` reads the sandbox into Sandbox Co, cleans it and runs the tie-out; it ends `PASS` (29 Nov 2026: 326 lines, 8 quantity-only, 1 no-account, 158 checks, 0 gaps) or `FAIL`. See the [runbook](../runbooks/quickbooks.md).
- The line-by-line comparison with the owner's export was run once from a script reading the export file and the cleaned rows (read only). Re-run it after any change to how the ledger is read, with a fresh export of the demo company made the same day (the dates move daily; Source-of-Truth report §7.1, finding 1).
