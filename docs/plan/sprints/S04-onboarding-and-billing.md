> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S04-onboarding-and-billing.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S4 · Onboarding and billing

[Master plan](../README.md) · [All sprints](README.md) · previous: [S3](S03-accounts-invites-and-the-admin-console.md) · next: [S5](S05-one-shape-for-data.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Onboarding a new client: company details, an optional card for the StratiqAI plan, the QuickBooks and Stripe connect steps (pretend ones until S6 and S7), and the "we're reading your books" screen. StratiqAI's own billing is built here, kept fully apart from reading the client's Stripe.

## Where it stands (20 Nov 2026)

Not started. Some billing groundwork exists (`packages/billing` signature check), and the import walls between the two Stripes are in place.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S3](S03-accounts-invites-and-the-admin-console.md), [S2](S02-the-frontend-nova-based-directed-by-arnav.md) |
| **Needs from outside** | A billing Stripe test account (S0.2.3). Plans and prices from the owner (DEC-16). |
| **Sprints that need this one** | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S14](S14-hardening-and-trust.md) |
| **Note** | The connect steps use stub connectors until S6 and S7. |

## The plan: goal, demo, chunks and blocks

**Goal:** a new client can complete onboarding on test data: company details, an optional card for their StratiqAI plan, the two connect steps (stubbed until S6/S7) and the "reading your books" screen. Billing is fully separate from the data connectors.

**Done when (demo):**
1. A fresh invitee goes through all 8 steps, can skip the card, can leave and come back to the same step.
2. Adding a card in Stripe test mode creates the StratiqAI subscription; the billing webhook updates our billing tables.
3. The connect steps work with stub connectors that pretend to succeed or fail, so every state is visible.
4. The "reading your books" screen shows live progress from the job runner, then opens the first-look tour.
5. A lint test proves billing code can't import the Stripe data connector.

**Sections:** §2 builds the screens; §3 builds billing and onboarding state. **Depends on:** S3, and S2 for the look (onboarding is designed in S2.3.1).

> **Frontend reset (20 Nov 2026):** the screens in this sprint start from Arnav's Nova frontend, in the look he directs in S2 (L15, L16). The AI CFO is called Nova (L17).

### S4.1 · Onboarding state

| ID | Block | Done when |
|---|---|---|
| S4.1.1 | `DB` `onboarding_progress` per company: details, plan (done/skipped), QuickBooks, Stripe, first sync, first look; timestamps | Migration + types |
| S4.1.2 | `BE` Step rules: which steps can be skipped (plan; Stripe if the company has no Stripe), which are required (details, QuickBooks), and where "resume" lands | Unit tests for each path |
| S4.1.3 | `BE` Progress events feed the admin console's clients list (S3.4.4) | Staff see progress live |

### S4.2 · Onboarding screens

| ID | Block | Done when |
|---|---|---|
| S4.2.1 | `FE` Welcome: what StratiqAI does in three lines, the steps ahead, the time it takes | Matches the S2 spec |
| S4.2.2 | `FE` Company details: display and legal name, website, stage, team size, fiscal-year start, timezone (for the morning email); currency fixed to USD with a note | Saves and validates |
| S4.2.3 | `FE` Plan & card: shows the plan your team chose; "add card" or "skip for now" | Both paths work |
| S4.2.4 | `FE` Connect QuickBooks: button, what we read and why (read-only), privacy note; states for connecting, success, failed, cancelled | All states visible with stubs |
| S4.2.5 | `FE` Connect Stripe: same pattern, plus "I don't use Stripe" | All states visible with stubs |
| S4.2.6 | `FE` Reading your books: per-source progress ("loading 24 months of invoices…"), safe to close, "we'll email you when it's ready" | Driven by real job events |
| S4.2.7 | `FE` First look: a short guided tour of the app, led by Nova (Nova's Wake/Boot intro and briefing, if Arnav kept them in S2.1.3) | Tour completes and marks progress |

### S4.3 · Billing (StratiqAI charging its clients)

| ID | Block | Done when |
|---|---|---|
| S4.3.1 | `DEC` `OWNER` Plans, prices, discounts, card required or not (DEC-16) | ADR merged |
| S4.3.2 | `BE` Products and prices in the billing Stripe account (test mode), created by a script so test and live match | Script reruns safely |
| S4.3.3 | `BE` Add-card flow with Stripe Checkout (or Elements), using the **billing** keys only | Test card succeeds |
| S4.3.4 | `BE` `POST /api/webhooks/billing`: signature check, idempotent handling of checkout completed, subscription created/updated/deleted, invoice paid/failed | Stripe CLI test events pass |
| S4.3.5 | `DB` `billing` schema: customers, subscriptions, invoices (ours, not the client's data) | Migration + types |
| S4.3.6 | `FE` Settings → Billing: current plan, card, invoices, "manage" through Stripe's customer portal | Portal opens in test mode |
| S4.3.7 | `BE` Entitlement check: is this company's plan active, trialing or past due; what happens when it lapses (banner; no data loss) | Unit tests per state |

### S4.4 · Keeping the two Stripes apart

| ID | Block | Done when |
|---|---|---|
| S4.4.1 | `SEC` Separate environment variable names (`STRIPE_BILLING_*` vs `STRIPE_DATA_*`), separate restricted keys | Env validation fails if one is reused for the other |
| S4.4.2 | `SEC` Separate webhook endpoints and signing secrets | Each endpoint rejects the other's events |
| S4.4.3 | `SEC` Import wall between `packages/billing` and `packages/connectors/stripe-data` (from S1.1.5) | Lint test fails on a crossing |
| S4.4.4 | `FE` Clear copy: "Your StratiqAI plan" (Settings → Billing) vs "Connect your Stripe revenue" (Connections) | Reviewed in the main session |
| S4.4.5 | `DOC` One page explaining the two Stripes for future developers | `docs/architecture/two-stripes.md` |

### S4.5 · Tests and docs

| ID | Block | Done when |
|---|---|---|
| S4.5.1 | `TEST` End to end: invite → all 8 steps (happy path), and the skip and resume paths | Playwright green |
| S4.5.2 | `TEST` Billing webhook tests from recorded Stripe CLI fixtures | Vitest green |
| S4.5.3 | `DOC` Onboarding flow and billing runbook (test cards, how to replay a webhook) | Docs merged |

### S4.6 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). Screens are designed in S2.6; this sprint feeds them real events. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S4.6.1 | `BE` The first-load jobs send counts (invoices read, customers found, accounts mapped, months loaded, checks passed) for the "Reading your books" counters (Nume; look from S2.6.19) | The counters move with real job events (S4.2.6) |
| S4.6.2 | `FE` "Read-only. Nova never changes your books." under each connect button (Puzzle, cfo.ai); extends S4.2.4 and S4.2.5 | On both connect steps |
| S4.6.3 | `BE` Measure the time from invite to first numbers for each company (master plan §12 targets under 15 minutes) | Shown in the admin console; it backs any "ready in N minutes" claim (W1.4.5) |
