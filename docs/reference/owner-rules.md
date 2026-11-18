# Owner's rules

Reference only since 18 Nov 2026: Arnav holds product authority.

Back to the [reference index](README.md).

This page records two lists the owner (Anshuman) set: his 19 non-design rules from the earlier proof of concept, and his 9-item SOC 2 checklist. Neither binds V1 by itself any more. Where a rule here and the [master plan](../plan/README.md) differ, the plan wins; where a rule here and the owner's later questionnaire answers differ, the answers are the later word.

## Part 1 · The 19 non-design rules

**Where they come from:** section 13 of `StratiqAI_Source_of_Truth_Report.md` (2 Nov 2026), "The owner's hard rules". That section took them from the earlier vendor's POC repository: the entries marked DECIDED with a client citation in its decision log, and the rows marked "Client" in its formulas document. Design rules (layout, chart periods, colours, fonts and so on) were deliberately left out of that section and are not recorded here either.

The "Since then" column shows what the owner's answers of 12 Nov (Q numbers) and the plan (L numbers) did to each rule.

### How the numbers are calculated

| # | Rule | Since then |
|---|---|---|
| 1 | **Runway** = cash you can spend ÷ average monthly burn over the last 6 complete months, as a simple equal average. With fewer than 6 complete months, no runway is shown at all | This is now "current runway", shown beside the headline projected runway (Q3). Runway is shown under 6 months with a lower-confidence warning (L14) |
| 2 | **Cash** means bank and cash accounts only. Credit cards and loans are never counted as cash | Stands |
| 3 | **Two burns** (25 Aug 2026). Operating Net Burn (the dashboard card) leaves out internal transfers, investor money, loans, interest, owner payouts and payments into a credit-card account. Runway Net Cash Burn (what runway divides by) includes loan repayments, interest and owner payouts, because that money really leaves the bank | Now four fixed names; "Runway Net Cash Burn" is renamed Net Cash Burn (Q7) |
| 4 | **Only complete months count.** The current month never enters the 6-month average. A quiet month with no activity counts as $0, but a month with no data is "unknown", never $0. The month a bank account opens is partial, not complete | Stands; locked (Q12) |
| 5 | Months where more money came in than went out count with their real figures. They are never rounded down to zero | Stands |
| 6 | **A transaction's category comes from the QuickBooks account section it sits in.** It is never guessed from the description or the "Split" column. The one exception is spotting "Opening Balance" setup entries | Stands. A blank Split means a multi-line transaction (housekeeping list) |
| 7 | **Uncategorised transactions** are always included in totals and never assigned a category. A notice appears when more than 10% of transactions (by count) are uncategorised | Stands; a Low item on the Action required list (Q6) |
| 8 | **Duplicate-looking transactions are counted, never removed** | Stands; each gets a "possible duplicate" notice (Q6). Window 10 days (L14) |
| 9 | **Gross Burn** = P&L expenses + cost of goods sold, using accounting dates. "Other Expenses" is never included. **Cash Burn** = money that actually left the bank | Restated in Q7 |
| 10 | **Recurring expense** = detailed (leaf-level) expense accounts that appear in at least 3 of the last 6 complete months (confirmed 14 Aug 2026) | Stands; locked (Q12) |
| 11 | **Stripe vs QuickBooks check:** warn once if Stripe MRR and P&L income differ by more than 10%. Cash revenue is never used for this check, and it never runs without MRR | Stands; the warning now names the likely cause (Q10) |
| 12 | **Only three files may feed a number:** QuickBooks Transaction Detail, P&L by Month and the Stripe Subscriptions export. A/R and A/P are never read, and unpaid invoices are never counted as cash | Retired for live data; replaced by the metric source map (Q1). MRR reads Stripe invoice lines (Q2) |
| 13 | The Transaction Detail drives the numbers. The P&L only double-checks them and never blocks the founder | Kept as written for live data, subject to a sandbox test (Q5) |
| 14 | A Stripe-only upload produces MRR, ARR and churn, and nothing else | Stands in spirit; V1 has no upload path recommended (DEC-18) |

### Product and scope

| # | Rule | Since then |
|---|---|---|
| 15 | Day-30 login is by invitation only. Both QuickBooks reports are required as a pair, with one active file per report type; a re-upload replaces the old file | Restated as one active source per data type (Q4). Invitation only still holds (L5) |
| 16 | The target customer is the non-finance-fluent, seed-stage B2B SaaS founder, in the owner's own words (10 Aug 2026) | Customer line is now "companies with CFO-level complexity and no full-time finance leader" (Q21) |
| 17 | The owner tests the platform himself before any outside design partner. Plan selection and checkout are out of Day-30 onboarding, and benchmarking is a Day-90 feature | Billing is now part of the plan (L7, DEC-16) |

### Working rules for the code (from the POC repo's own `CLAUDE.md`, set by the earlier vendor)

| # | Rule | Since then |
|---|---|---|
| 18 | No "Co-Authored-By: Claude" lines in commits or pull requests. Only the main session commits, and only when asked. Commit messages and branch names follow enforced formats | Applied to the old repo. This repo's own rules are in its `CLAUDE.md` |
| 19 | No repo document may reference the product owner's private local notes folder | Applied to the old repo |

### What the report said these rules changed

- The Net Burn conflict between the specs is resolved by rule 3.
- Craig's runway is withheld, because only 4 complete months exist (rule 4).
- Northstar's cross-bank duplicates must both be counted (rule 8).
- Runway Rules v1.0 conflicts with rule 12, because it projects from open invoices and bills.
- Credit-card payments: rule 3 excludes payments into a card account. Card settlements booked directly as expenses, like Northstar's Brex payments, still count.

## Part 2 · The owner's 9-item SOC 2 checklist

**Where it comes from:** the owner's answer to Q21 in the questionnaire of 12 Nov 2026 ([owner-answers-2026-11-12.md](owner-answers-2026-11-12.md)), repeated as a row in his V1 scope table. It is not in the Source of Truth report, which mentions SOC 2 only once, as a "later" roadmap item. He wrote: "We plan to certify in the next few months, so please design for it from day one."

1. **Access.** Every person and tool gets only the access it needs. Two-step sign-in on all accounts. Customer data is kept separate per company.
2. **Secrets.** Stripe keys and QuickBooks tokens are stored encrypted and never appear in code, logs, chat or screenshots.
3. **Encryption.** All data encrypted in transit and at rest, including backups.
4. **Audit log.** Record who did what and when (sign-ins, connections, dismissals, assumption changes, engine runs). Entries can be added but never edited or deleted.
5. **Change control.** All code changes go through review and version history. Test and live are separate. No testing on a real customer's data.
6. **Monitoring and backups.** Alerts when a sync or job fails. Daily backups, and a restore test at least once so we know it works.
7. **Data lifecycle.** A written rule for how long data is kept, and a way to delete a customer's data when they ask.
8. **Vendors.** Keep a simple list of every outside service that touches customer data (QuickBooks, Stripe, hosting, the AI provider, email) and what it receives.
9. **Incident plan.** A one-page plan for what we do if something goes wrong, and who is told.

He also asked for anything missing to be added and for its effect on the timeline. The working version of this checklist belongs in `docs/security/`.

## Related rule from the same answer: auditable by design

"Every output must trace back to its source data, the financial model and rules version, the metric definition (the metric source map, Q1), and the calculation. The saved engine run (Q14) is what makes this possible. If a number cannot be traced, it does not ship." (Q21)
