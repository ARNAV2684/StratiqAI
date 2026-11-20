# S7 — Memory, Connections, Board Report

**Objective:** show the "persistent" half of the foundational layer (Nova remembers decisions and checks what really happened), where the data comes from, and a one-click investor update.

## Scope
- **Memory:** a timeline of decisions, both seeded ones and ones saved this session. Each entry shows:
  - what we decided, and why
  - what Nova predicted
  - what actually happened
  - an accuracy chip
- **Connections:** QuickBooks, Stripe, bank (Mercury via Plaid), Gusto, Brex, HubSpot. Each shows its status, last sync, and what Nova reads from it. Plus an "accountant access" card.
- **Board Report:** a printable monthly investor update (headline, numbers, chart, wins, risks, asks)

## Acceptance checks
- [x] Saved decisions show at the top of Memory
- [x] The report prints cleanly

## Result
**Done.** Memory shows a timeline of decisions, predictions and outcomes with accuracy chips, a 4/4 track record, and "What I know about Northstar" facts; decisions saved this session appear at the top as Tracking. Connections shows 6 live sources plus the **data flow diagram (Sources → Math engine → Memory → Nova; foundational vs top layer)**. Board Report is a paper-style October investor update with a verified badge and print support.
