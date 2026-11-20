# Competitor: cfo.ai ("Meet Ari, your AI CFO")

**Seen:** 1 Nov 2026 · https://cfo.ai/
**Why it matters:** this is the same category name and the same promise. It's also **publicly endorsed by Garry Tan (CEO, Y Combinator)** on their homepage. YC partners will compare StratiqAI to it in the first minute.

## What they are

- **Pitch:** "Ari connects to your ledger, bank and payroll, keeps one model of the company current, and tells you what changed before you ask."
- **Who it's for:** companies with numbers people. Their two modes are "I work at a company" and "I'm a fractional CFO". The nav lists Founders, Chiefs of staff, Fractional CFOs and Finance teams. Every example is a **~$100M ARR company** (Veyra Systems, 542 people) with a board package, FP&A and plan vs actual.
- **Moat claim:** **REAM**, "spreadsheet infra built for agents". The financial model lives in an n-dimensional store an agent can query (`revenue[month=sep 26]`) instead of an agent re-reading a messy Excel workbook every time.
- **Integrations:** NetSuite/QuickBooks, Rippling/ADP, Mercury/Brex, Stripe/Paddle, Salesforce/HubSpot, Snowflake/Looker, Google Sheets/Excel.

## Features shown

| Feature | How they show it |
|---|---|
| Builds your model | Scenarios (Main / Upside / Downside), P&L, cash flow, headcount |
| Proactive messages | "It messages you first when something moves." A 7:04 AM app message: overnight rebuild done, checks pass, ARR/EBITDA/cash, plus "one move: churn up" |
| Variance to the invoice | "Gross margin 1.1 pts under plan. What moved?" → cloud hosting, traced to two invoices; each line links to its source |
| Board deck | The first draft arrives two weeks early, lives on the model, and updates as the numbers move. Ari also coaches what to say ("Boards punish surprises, not problems") |
| Big-bet modelling | "What if we hire 30 salespeople now?" → a **waterfall**: plan $18.7M → growth −$3.6M → hires −$2.7M → cloud −$1.2M → worst case $11.2M |
| Board summary | Plan vs actual table and EBITDA margin chart (solid = actual, dashed = plan) |

**Look:** warm dark brown and cream, a large editorial serif, a terminal/mono agent transcript, a spreadsheet hero. Calm and "finance-native".

## How StratiqAI is different (keep this sharp)

| | cfo.ai (Ari) | StratiqAI (Nova) |
|---|---|---|
| Customer | Finance-literate operators, FP&A, fractional CFOs; Series B+ scale examples | **Seed founders with no finance person and no finance vocabulary** |
| Language | Finance-native (EBITDA, billings, NRR, plan vs actual) | **Plain English first**, the term second, math on request |
| Form | Agent chat plus model plus app messages | **A companion that walks you through your own dashboard**, out loud |
| Core question | "What moved vs plan?" | "Are we okay? How long do we have? Can I afford this?" (**default alive**) |
| Memory | One current model | **Decisions + predictions + what actually happened**, scored over time |
| Human team | Built for the finance team | **For founders before they have one**; hands off to an outside accountant |

**One-line positioning for the YC video:** "cfo.ai gives finance teams a superpower. StratiqAI is for the 90% of founders who don't have a finance team yet, and don't speak finance."

⚠️ Their "Founders" nav item means they'll claim our segment too. Our proof has to be **experiential**: a founder understands their runway in 30 seconds without knowing a single term. The demo should lead with that, not with features they also have (scenarios, board reports, hiring what-ifs).

## Ideas worth adopting (not copying the look)

**Status (1 Nov 2026): all five are built.**
1. `/` is now `src/pages/Wake.tsx`, a phone lock-screen notification; the old boot moved to `/boot`.
2. `src/data/ledger.ts` + `src/engine/trace.ts` + `src/components/SourceTrace.tsx`: "Trace to source" in Show the math (cash, money in, money out, net burn), in Plan vs actual, and on the category names under "What changed".
3. `src/components/RunwayWaterfall.tsx` + `runwayWaterfall()` in `projection.ts`, in the Decision Lab verdict panel.
4. `src/engine/checks.ts`: the Command Center trust line plus a "See the checks" modal. 22 checks are computed live; the other 192 stand in for backend reconciliations.
5. `OCTOBER_PLAN` in `company.ts` + `planVsActual()` in `metrics.ts`: the "Plan vs actual" block in Last month, which Nova narrates.

**Status: all 5 shipped in S9** (`sprints/S9-cfo-ai-response.md`).

1. **Nova messages you first.** A morning push (phone/Slack/email mock) that opens the app. That's a stronger first 5 seconds of video than our boot screen.
2. **Trace to source.** Every number in "Show the math" links down to the transactions/invoices behind it.
3. **Waterfall for decisions.** In the Decision Lab, show "today → hire → raise → result" as a runway waterfall in months. It's clearer than two lines for a non-finance founder.
4. **"Checks pass" trust line.** "Books synced overnight · 214 checks passed" on the Command Center.
5. **Plan vs actual,** founder-style: "We said we'd spend $165K in October; we spent $178K."
