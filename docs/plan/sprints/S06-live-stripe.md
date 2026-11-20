> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S06-live-stripe.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S6 · Live Stripe

[Master plan](../README.md) · [All sprints](README.md) · previous: [S5](S05-one-shape-for-data.md) · next: [S7](S07-live-quickbooks.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Live Stripe: the founder clicks once to connect their Stripe; 24 months of history load; new changes arrive every night and on "Refresh now". Raw first, then cleaned.

## Where it stands (20 Nov 2026)

Early code fixed and parked on `parked/s6-s7-connectors` (draft #378). Not merged.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S4](S04-onboarding-and-billing.md), [S5](S05-one-shape-for-data.md) |
| **Needs from outside** | A Stripe platform account with Connect turned on (S0.2.2), from Arnav or the owner. |
| **Sprints that need this one** | [S9](S09-dashboard-on-real-numbers.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [S16](S16-first-real-founder.md) |
| **Note** | If the Connect account isn't ready when the walk reaches S6, the recommended flow suggests S8 → S9 → S10 first (Arnav decides). |

## Background (from Phase 3 · Data in (S5, S6, S7))

The rule for this whole phase: **store an exact raw copy first, then build a cleaned copy from it.** Never clean before storing. QuickBooks data is tidy in format but raw in meaning: uncategorised spending, the same payout recorded twice, transfers between the company's own accounts, edits and deletions made months later. Stripe data is cleaner, but it has test-mode records, refunds, fees and annual plans that need care.

## The plan: goal, demo, chunks and blocks

**Goal:** one click connects a Stripe account. 24 months of history load, changes arrive every night and on "Refresh now", and the cleaned Stripe tables hold everything MRR, ARR and churn need.

**Done when (demo):**
1. In onboarding, "Connect Stripe" opens Stripe, the founder approves read-only access, and they land back on our page as connected.
2. The first load of the sandbox's 24 months completes with live progress on the "reading your books" screen.
3. Changing a subscription in the sandbox shows up after "Refresh now", and after the nightly run.
4. "Last synced at" is correct, and a broken connection shows "may be out of date" plus a reconnect button.
5. The MRR inputs reconcile with the MRR on Stripe's own Billing overview, or the difference is explained (the familiarity trap).

**Sections:** §4. **Depends on:** S4 (onboarding steps), S5 (schema), S0.5.1 (method).

### S6.1 · One-click connect

| ID | Block | Done when |
|---|---|---|
| S6.1.1 | `BE` Start and callback routes for the method chosen in DEC-08 (state parameter, CSRF protection, error handling) | The round trip works on the sandbox |
| S6.1.2 | `BE` `SEC` Store the connected account ID and any tokens encrypted (DEC-07); never in logs or the browser | Secret scan + log check pass |
| S6.1.3 | `BE` Disconnect: revoke access at Stripe, mark the connection disconnected, keep the data marked "disconnected" | Works and is logged |
| S6.1.4 | `FE` Connect states wired to the real flow (connecting, connected, failed, cancelled, reconnect) | Matches the S2 spec |
| S6.1.5 | `DOC` Connect sequence diagram and a runbook for testing with the sandbox | Docs merged |

### S6.2 · First load (24 months)

| ID | Block | Done when |
|---|---|---|
| S6.2.1 | `BE` Job: list and page through customers, products, prices, subscriptions, invoices + lines, charges, refunds, payouts, balance transactions, disputes, credit notes | All objects land in `raw_records` |
| S6.2.2 | `BE` Steps that resume after a failure (cursor saved per object type); pacing within Stripe's rate limits | A killed job resumes where it stopped |
| S6.2.3 | `BE` Progress events per object type to the "reading your books" screen and the admin console | Live progress shows |
| S6.2.4 | `BE` Email the founder when the first load finishes (if they left the page) | Email arrives |

### S6.3 · Keep fresh

| ID | Block | Done when |
|---|---|---|
| S6.3.1 | `BE` `POST /api/webhooks/stripe-data` for connected-account events: signature check, idempotent by event ID, ordering-safe | Test events are processed once |
| S6.3.2 | `BE` Nightly catch-up from Stripe's events list since the last sync (covers missed webhooks) | Missed events are recovered |
| S6.3.3 | `BE` "Refresh now" (rate-limited per company) | Button triggers a sync |
| S6.3.4 | `BE` Schedule: one sync per company per night, in the company's timezone, after which an engine run is queued | Runs nightly locally |

### S6.4 · Raw → cleaned

| ID | Block | Done when |
|---|---|---|
| S6.4.1 | `BE` Mappers from raw Stripe objects to the cleaned tables (amounts in cents, currency, service periods, discounts) | Unit tests on fixtures |
| S6.4.2 | `BE` Edits create a new version; deletes and voids are marked, never erased | Tests prove history is kept |
| S6.4.3 | `BE` Flag test-mode records (they are ignored in sums for real companies, and counted for the practice company via its test-company setting) | Tests for both settings |
| S6.4.4 | `BE` Non-USD rows stored, flagged and left out of sums | Test proves exclusion |

### S6.5 · Sync status and health

| ID | Block | Done when |
|---|---|---|
| S6.5.1 | `BE` Sync log per run (counts, duration, errors) and "Last synced at" per connection | Shown in Connections |
| S6.5.2 | `BE` A failed sync or broken connection creates a High item (consumed by S13) and keeps the last good data | Test covers both |
| S6.5.3 | `FE` Connections page: status like Stripe's own app pages (connected, last synced, Refresh now, reconnect, disconnect) | Matches the S2 spec |

### S6.6 · Tests and the familiarity check

| ID | Block | Done when |
|---|---|---|
| S6.6.1 | `TEST` Connector unit tests on recorded fixtures (no network in CI) | Green in CI |
| S6.6.2 | `TEST` A sandbox end-to-end run (local, on demand): connect → first load → change → refresh | Script documented |
| S6.6.3 | `TEST` Compare our MRR inputs with the MRR on Stripe's Billing overview for the sandbox; write down every reason they may differ (annual plans, discounts, timing) | `docs/data/stripe-mrr-reconciliation.md` |
