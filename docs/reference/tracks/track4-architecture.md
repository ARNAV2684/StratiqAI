# Track 4 · Architecture and docs (summary)

Back to the [track notes](README.md).

Written 11 Nov 2026. Source: the seven files at the root of the Drive folder, compared with the V1 Deliverables sheet (4 Nov 2026) and the POC code (last commit 31 Aug 2026). The POC is the earlier vendor's file-upload app; V1 is built from scratch, so the "what the code has" column below is background, not a starting point.

## The seven documents, newest first

| Document | Date | Weight given | One line |
|---|---|---|---|
| V1 Deliverables (Google Sheet) | 4 Nov 2026 | Highest: the yardstick | Six deliverables, each with "what complete means". See [v1-deliverables.md](../v1-deliverables.md) |
| Architecture Final (PDF) | 29 Oct 2026 | High for the design, low for its status labels | Six layers; several "LIVE TODAY" labels are wrong |
| Company Narrative (PDF) | 29 Oct 2026 | Medium | Problem, customer, pricing, and the test of $45K contracted ARR by 31 Mar 2027 |
| Month-1 Build Plan v2 | 27 Oct 2026 | Medium | 33 tasks, none started; written before V1 was defined |
| POC Non-Technical Code Guide | Sep 2026 | High | The most accurate account of what was built |
| Designli MSA + Work Order | 8 Jul 2026 | Legal only | The Drive copy is signed by Designli only. The owner says it has since been countersigned (Q23) |
| Technical Assessment (Designli) | 12 Dec 2025 | Low | A pre-sales proposal. Its linked diagram belongs to another project; do not use it |

## The design rules everyone agrees on

From the Architecture PDF: data flows up through connectors → ingestion → one canonical store → the deterministic engine and memory → one API → the front end. The AI explains and never calculates. The API is the only door. The front end displays and never calculates.

## V1 deliverables against the POC code

| V1 item | What the POC had | Gap |
|---|---|---|
| 1 Canonical schema | Tables for transactions, facts and Stripe records, each linked to an uploaded file. Currency only on Stripe tables | No schema document; no source-record IDs, per-record currency or basis, or links between records |
| 2 Live QuickBooks + Stripe | None. Connection keys stored as plain text | Everything, including deletions, visible sync status and reconnect |
| 3 Engine, one result set | Shared formulas, recalculated on every read | No saved run that every screen reads |
| 4 Financial memory | None. One scenario row per type, overwritten on save | Versions, author, reason, effective date |
| 5 Assumption controls | One Custom scenario with two ±20% growth sliders | No list of permitted inputs; no base forecast |
| 6 Grounded chat | A context assembler and a checker that catches unsupported figures | No per-number evidence; freshness per file, not per sync |

## Conflicts C1–C12

- **C1 What is live.** The PDF marks a 13-week forecast, Risk Radar, LangChain and Gemini as live; the code has none. It understates sign-in, which was built.
- **C2 Stack.** Documents name NextAuth, Casbin, LangChain, pgvector, EC2 and ElevenLabs; the code ran on ECS with none of the first four in use.
- **C3** The Technical Assessment's diagram is from another project (tables such as "trials" and "appointments").
- **C4 Memory.** The Narrative bets on decision memory; the V1 sheet asks for versioned assumptions. → Q11.
- **C5 Growth rates.** A product-owner ruling said AI-generated rates; the code used P&L-derived rates. → Q9.
- **C6** The plan says the vendor's engagement ended; the Narrative says V1 relies on external engineering.
- **C7** The work order says one month in one place and "3 Month agreement" in another.
- **C8** The Narrative's $220K liquidity example needs receivables and commitments, which V1 leaves out.
- **C9 Customer.** Fractional-CFO users (Narrative) against the non-finance seed founder (old rule 16). → Q21.
- **C10** USD, QuickBooks and Stripe only, yet 2 of 3 signed LOIs are India-based on Razorpay. → Q17: they come after V1.
- **C11** The Month-1 plan does not cover what the V1 sheet adds.
- **C12** Under five months from 11 Nov to the ARR deadline, with nothing built.

## Tension with the owner's old hard rules

- Rules 12, 13 and 15 were written for uploaded files and needed restating for live data. → Q1, Q5, Q4.
- The 6-month window, burn definitions and complete-month logic must sit outside anything a founder can change. → Q12.
- A Stripe-only company gets MRR, ARR and churn only; a live connector must not widen that.

## Useful detail to keep from the older documents

- **QuickBooks:** OAuth 2.0 with a realm ID; refresh tokens stored encrypted; incremental sync by last-updated time.
- **Stripe:** refunds as negative revenue events; payout-to-bank reconciliation.
- **Staging fields:** source system, realm ID, entity type and ID, raw payload, extracted-at, run ID.
- **Code Guide advice:** one connector contract, source-agnostic raw staging, idempotent normalisation, provenance on every metric, a structured memory schema before any vector search, golden test companies.

## Corrections it made

- The Month-1 plan has 33 tasks, not the 37 the 2 Nov audit counted.
- No "V1 Technical Blueprint" exists in Drive, though the Code Guide asks for one. The master plan now fills that role.

## What changed afterwards

The plan of 18 Nov replaces the POC's stack entirely: Supabase for data and sign-in, Vercel for hosting, local first (L10). References to Auth0, AWS, NestJS and ECS on this page are history.
