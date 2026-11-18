# V1 Deliverables sheet and V1 Build Plan v2

Back to the [reference index](README.md).

Two earlier statements of what V1 is. Both are reference only; the [master plan](../plan/README.md) is the working plan.

## 1. V1 Deliverables sheet (Drive, 4 Nov 2026)

A Google Sheet written by the owner. It lists six deliverables in two columns, "Deliverable" and "What complete means". It has no owners, dates, priorities or tests. The sheet itself stays in Drive and is not copied here.

### A note on the source

The Source of Truth report is dated 2 Nov 2026, two days before the sheet, so **it says nothing about the V1 Deliverables sheet**. Its only nearby content is its roadmap, which placed live connectors in the Month-1 plan and listed SOC 2 under "later". The summary below therefore comes from the Track 4 notes (11 Nov 2026), which read the sheet and used it as the yardstick. The wording is Track 4's paraphrase, not the sheet's exact text.

### The six deliverables

| # | Deliverable | What complete means |
|---|---|---|
| 1 | **Canonical financial schema** | A documented internal model for the QuickBooks and Stripe records the metrics and forecasts need. It keeps source, currency, dates, accounting basis and relationships, and is designed so banking can be added later |
| 2 | **Live QuickBooks and Stripe integrations** | Authorisation, historical load, automatic refresh, handling of updates and deletions, no duplicates, reconnect handling and a visible sync status. All of it feeds the canonical model |
| 3 | **Deterministic engine** | Existing calculations are verified and adapted to the canonical model. Dashboard, forecasts, scenarios and chat all use the same calculated results |
| 4 | **Basic financial memory** | Default assumptions, founder overrides, effective dates, reasons, authors and version history. Keeps the assumptions behind every saved forecast or scenario |
| 5 | **Founder assumption controls** | The founder can inspect assumptions, change the inputs they are allowed to change, preview the impact, and save to a scenario or explicitly to the base forecast |
| 6 | **Grounded CFO chat** | Explains current finances and scenarios using calculated results, source evidence, active assumptions and data freshness. Says what information is missing instead of inventing answers |

**Not in the sheet's V1:** Plaid and banking (only "accommodate later"), Google Sheets, voice, alerts and Risk Radar, vector search, decision journalling and similar-case search, receivables and payables. The sheet does not say whether file upload stays.

### How the owner changed it on 12 Nov

In his questionnaire answers the owner corrected six rows and added six (the "V1 scope table" at the end of [owner-answers-2026-11-12.md](owner-answers-2026-11-12.md)).

Corrected:

- **Assumption controls:** "save to the base forecast" is dropped. Changes happen in a Custom scenario only (Q12, Q13).
- **Schema:** a raw layer and a canonical layer, the metric source map, and currency on every record (Q1, Q17).
- **Integrations:** 24 months on first load, a nightly refresh that doubles as a full re-check, Refresh now, a pasted Stripe key, a test-company setting (Q15, Q16, Q18).
- **Engine:** every run saved; Base is model-driven; Best and Worst fixed by rule; four burn names (Q3, Q7, Q13, Q14).
- **Memory:** a Decisions history (Q11).
- **Chat:** reads only the latest saved run and labels Custom answers (Q13, Q14).

Added: dashboard and feedback button; data checks and the Action required screen; the daily email alert; auditability; SOC 2 readiness; the test plan.

### How the plan differs from both

The master plan keeps the engine and data rules above (L13) and changes these: one-click Stripe instead of a pasted key (L6); a new design, not the POC screens (L12); no CSV upload fallback is recommended (DEC-18); Supabase and Vercel instead of the earlier stack (L10); and it adds accounts, onboarding, billing, an admin console and the main website, which neither the sheet nor the answers cover.

## 2. V1 Build Plan v2 (14 Nov 2026)

- **Link:** https://claude.ai/artifact/D2CLMfEM42mq3rAYHhqCij
- A private page on Arnav's Claude account, first published 11 Nov and updated in place to version 2 on 14 Nov.

What version 2 holds, per the Track 5 notes: V1 as twelve items; the agreed rules; the 32 metrics from the Metric Source Map; a Level 0 diagram; Level 1 (eight jobs P1–P8, eight stores D1–D8); Level 2A–2E; a nine-goal ladder; auditability; and the SOC 2 checklist.

Its goal ladder: G0 set up → G1 raw and cleaned copy plus the metric source map → Lane A: G2 live Stripe, G3 live QuickBooks, alongside Lane B: G4 saved runs, G5 memory and Custom scenario, G6 grounded chat → G7 Watch (checks, Action required, daily email) → G8 merge.

It listed as still to pin down: the short-history growth formula; map decisions D4, D5, D8 and D9; date rules for the map-only metrics; whether a Stripe test account can hold 24 months of back-dated history; and how QuickBooks and Stripe behave on edits and deletes. These are now DEC-20 and the S0.5 spikes in the plan.

**Standing:** superseded by the master plan of 18 Nov. It still assumes the owner's Q15 (pasted key), the POC's sign-in and the Nova screens; see [lucid-field-map.md](lucid-field-map.md) for the same list of what is out of date. The matching diagrams are the V1-0 to V1-3 pages of the Lucid document.
