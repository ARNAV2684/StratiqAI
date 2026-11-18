# Track 5 · Overall status (summary)

Back to the [track notes](README.md).

Maintained 11–14 Nov 2026. Track 5 combined what the other four tracks reported; it did not re-read their sources. This page records the position on 14 Nov. The master plan of 18 Nov came later and wins wherever it differs.

## Headline on 11 Nov

None of the six V1 deliverables was complete. The POC was file-upload only, the Month-1 plan had 0 of 33 tasks started, and the test data could not prove V1: no company paired genuine QuickBooks with genuine Stripe, and no sample had record IDs or edit history.

## Timeline

| Date | What happened |
|---|---|
| 2 Nov | Source of Truth report (the baseline audit) |
| 4 Nov | Owner's V1 Deliverables sheet |
| 11 Nov | Four tracks report; a 23-question questionnaire and a draft build plan are written |
| 12 Nov | Owner answers all 23 questions; the final sign-off line is left blank |
| 13–14 Nov | Metric Source Map read; Arnav rules that the questionnaire answers win; Build Plan v2 published |
| 18 Nov | Arnav holds product authority; build from scratch (see the master plan) |

## The owner's answers in one line each

- **Q1** Fetch and store everything as a raw copy and a cleaned copy. The three-files rule is retired; a metric source map decides what feeds each number.
- **Q2** MRR from invoice lines linked to a subscription; net of discounts; recurring only; annual ÷ 12.
- **Q3** Monthly method. Projected runway is the headline; current runway beside it. Start from the last 3 complete months. Confidence label. Backtest first.
- **Q4** One active source per data type; a broken connection never falls back to upload.
- **Q5** The live ledger report drives the numbers, the P&L report checks them, the change feed says what to pull again. A sandbox test comes first.
- **Q6** Sync duplicates stored once by source ID; look-alikes counted and flagged. New: an Action required screen and a daily email.
- **Q7** Four burn names: Gross Burn, Cash Burn, Operating Net Burn, Net Cash Burn.
- **Q8** Monthly, 24 months; "more than 24 months" plus the lowest balance; no 13-week view.
- **Q9** P&L average growth; caps of 20% (months 1–12) and 10% (13–24).
- **Q10** The 10% revenue warning stays and names the annual-plan cause.
- **Q11** Memory = versioned assumptions plus a Decisions history.
- **Q12** Definitions locked; only Custom scenario inputs change, plus bank-account confirmation.
- **Q13** Base, Best, Worst and a chart-only Custom. "Save to base forecast" dropped.
- **Q14** Every engine run saved; the chat cites the run.
- **Q15** Pasted read-only Stripe key (the plan's L6 replaces this with one-click Stripe).
- **Q16** 24 months on first load; sync once a night; Refresh now.
- **Q17** USD only; non-USD stored, left out and flagged.
- **Q18** Northstar rulings accepted; add a "test company" setting.
- **Q19** A scripted practice company; the owner signs off the answer key.
- **Q20** POC screens in V1, Nova later (overtaken by the plan: a new design, L12).
- **Q21** One customer line and one pitch line; auditability; a 9-item SOC 2 checklist.
- **Q22** All accounts company-owned. **Q23** Contract countersigned.

Full text: [owner-answers-2026-11-12.md](../owner-answers-2026-11-12.md).

## Map against answers: the ruling of 14 Nov

The Metric Source Map was written without the answers folded in. Arnav decided that **the questionnaire answers win** on all seven points where they differ (MRR, forecast starting point, growth caps, burn names, projected runway rule, scenario inputs, CTO review). This is locked decision L13. The table is in the [map index](../metric-source-map/README.md).

Not covered by that ruling and still open: map decisions D4, D5, D8 and D9; the short-history growth formula; and the map-only items (estimated cash today, cash-out date, the 30-day burn window, driver drill-down, Stripe collections and fees, tie-out checks).

## Arnav's own decisions of 14 Nov

- **Runway with fewer than 6 full months:** show it with a lower-confidence warning (L14). A rule for short history is still needed.
- **Look-alike window:** 10 days instead of 7, so SaaS North's two payments (9 days apart) are flagged (L14).
- **Who builds:** Arnav alone with Claude, from scratch, in a new repository.
- **Front end:** parked on 14 Nov; settled on 18 Nov as a new design.

## Points Track 5 flagged

1. SaaS North's payments are 9 days apart, so a 7-day rule misses them.
2. "The live demo's screens stay as they are" is ambiguous between the sales demo and the POC app.
3. The owner's answers do not say what the new headline runway shows with under 6 months of history.
4. Best and Worst windows, the 3-month starting average and the two-stage caps are new formulas, so every expected value needs recomputing.
5. Scope grew (Action required, daily email, SOC 2, auditability) while the ARR deadline of 31 Mar 2027 did not move.
6. Not checked: whether a Stripe test account can hold 24 months of back-dated history.

## Links recorded

- V1 Build Plan v2: https://claude.ai/artifact/D2CLMfEM42mq3rAYHhqCij
- Lucid document with all diagrams: see [lucid-field-map.md](../lucid-field-map.md)
- Live sites on 11 Nov: the marketing site on Framer, a static sales demo, and the POC's dev and staging apps. The production app addresses were never launched.

## Corrections to the 2 Nov audit

Corrupted Northstar cells: about 60, not 7. Craig's "Miscellaneous" $2,916: ordinary vendor bills, not Opening Balance entries. Craig's $200 transfer: inside a multi-line deposit. Craig's date shift: exactly +3 days. Month-1 plan: 33 tasks, not 37.
