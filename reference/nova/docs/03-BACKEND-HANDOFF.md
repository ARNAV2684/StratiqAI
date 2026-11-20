# Backend hand-off: what the foundational layer must provide

The frontend already runs on a stand-in for the foundational layer (`src/engine` + `src/nova/brain.ts`). Replacing it with real services is mostly swapping these modules for API calls. **The UI does not need to change.**

## 1. Integrations (sources)

QuickBooks/Xero, Stripe, bank via Plaid, Gusto/Rippling, Brex/Ramp, HubSpot/Salesforce.
→ Normalised into a ledger: monthly records shaped like `MonthRecord` in `src/data/company.ts`, plus receivables, payables, customers and subscriptions.

## 2. Math engine (deterministic, no LLM)

| Frontend function | Endpoint (suggested) | Notes |
|---|---|---|
| `SNAP` (metrics.ts) | `GET /metrics/snapshot` | cash, revenue, spend, net burn, MRR, ARR, growth, gross margin, churn, NRR, burn multiple, CAC payback, rule of 40 |
| `SERIES` | `GET /metrics/history?months=12` | monthly revenue, spend, net burn, cash, MRR |
| `outcome(scenario, decisions)` | `POST /projections` | body: `{ revGrowth, spendGrowth, decisions[] }` → points, runway, cash-out, break-even, default alive |
| `growthNeededToBeAlive` | `POST /projections/default-alive` | solve for the required growth |
| `FORECAST` (forecast13.ts) | `GET /forecast/13-week` | bottom-up weekly cash |
| `METRICS` catalog | `GET /metrics/explain` | plain sentence, status, why, todo and **math lines** per metric. The "Show the math" contract |

Rule: **every response includes its math lines.** That is the trust story.

## 3. Persistent memory

| Frontend | Endpoint | Notes |
|---|---|---|
| `useApp.memory` | `GET/POST /memory/decisions` | decision, why, prediction, actual, accuracy |
| Memory "facts" | `GET/POST /memory/facts` | goals, preferences, patterns (e.g. "Harbor pays late") |
| Outcome checker | nightly job | scores predictions against the books → accuracy |

## 4. Nova (top layer)

| Frontend | Replace with |
|---|---|
| `askNova(question) → Answer` (brain.ts) | `POST /nova/ask` → **the same `Answer` JSON shape** (verdict, headline, body, stats, chart, math, next, actions, speak, followups). An LLM *routes and writes*; numbers come only from the math engine via tool calls. |
| Page briefings (`usePageBriefing`) | `GET /nova/briefing?page=command` → `NovaLine[]` |
| `ALERTS` | `GET /alerts`, from a nightly rules + anomaly job |
| Voice (`voice.ts`) | ElevenLabs/OpenAI TTS streaming. Keep `novaPulse` for the orb's speech animation |
| Accountant hand-off | `POST /handoffs` → email/Slack to the accountant with context |

## 5. Suggested architecture diagram (for the YC video)

```
[QuickBooks][Stripe][Bank][Payroll][Cards][CRM]
                 │  sync + normalise
                 ▼
   ┌──────── FOUNDATIONAL LAYER ────────┐
   │  Math engine (deterministic)       │  ← every number traceable
   │  Persistent memory (decisions,     │  ← predictions vs outcomes
   │  facts, patterns)                  │
   └────────────────────────────────────┘
                 │  tool calls (numbers only)
                 ▼
   ┌──────────── TOP LAYER ─────────────┐
   │  Nova: briefings · Q&A · alerts ·  │
   │  decision lab · board reports      │
   └────────────────────────────────────┘
          │                    │
       Founder        Accountant / finance team
```
