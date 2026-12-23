> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S04-onboarding-and-billing.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S4 · Onboarding and billing

[Master plan](../README.md) · [All sprints](README.md) · previous: [S3](S03-accounts-invites-and-the-admin-console.md) · next: [S5](S05-one-shape-for-data.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Onboarding a new client: company details, an optional card for the StratiqAI plan, the QuickBooks and Stripe connect steps (pretend ones until S6 and S7), and the "we're reading your books" screen. StratiqAI's own billing is built here, kept fully apart from reading the client's Stripe.

## Where it stands (24 Nov 2026)

**Started in the walk on 24 Nov** (Arnav: "lets start s4"). Built without billing in PR #402, **parked unmerged on 26 Nov** (CI fails two older sign-in tests; see the end of this page).

Not started before that. Some billing groundwork exists (`packages/billing` signature check), and the import walls between the two Stripes are in place.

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

## The walk: briefing, Arnav's words, what was done

### S4 · Onboarding and billing — briefing (23 Nov 2026)

Asked for by Arnav on 23 Nov: "give me a brief of sprint 4". S3 was fully built and merged that day (#400, #401); S3 closes on "Move to the next sprint".

#### In one line

A newly invited founder walks through onboarding inside the real app, and StratiqAI can charge them for their plan, without ever mixing that with reading their own Stripe.

#### What this sprint delivers

At the end: a founder who just set their password goes through 8 steps (welcome, company details, plan and card, connect QuickBooks, connect Stripe, reading your books, first look), can skip the card, can leave and come back to the same step. Adding a card (test mode) starts their StratiqAI subscription, and Settings → Billing shows plan, card and invoices. The connect steps use pretend connectors that can succeed or fail, until S6 and S7 make them real. Our team sees each client's progress in the admin console.

#### What exists already

- **The 8 screens, in Nova's look:** designed and built as a preview in S2 (P2) at `localhost:3000/design/onboarding`, on the practice company. Nothing behind them yet.
- **The real `/onboarding` page** is a one-line placeholder ("The onboarding steps arrive in S4"), which S3.6's journey test lands on.
- **Billing groundwork:** `packages/billing` checks Stripe's webhook signature; the walls that keep the two Stripes' code apart are in place; ADR-0023 (a separate billing Stripe account) is accepted.

#### What is missing from outside (as of 23 Nov)

- **The billing Stripe test account:** `STRIPE_BILLING_*` keys are empty. Blocks S4.3 (cards and subscriptions).
- **Prices (DEC-16, ADR-0030):** provisional only ($260 Design Partner, $280 Early Bird, $400 Standard a month; card optional). The owner hasn't signed off; the owner-call answers were never recorded.
- Not needed in S4: the Intuit app keys and the Stripe Connect platform account (S6, S7). The Intuit keys are now in the secrets file; Stripe Connect is still empty.

#### Recommended order

1. **S4.1 Onboarding state:** a saved record of each company's steps (done, skipped, where to resume), the rules for which steps can be skipped, and progress feeding the admin console.
2. **S4.2 Screens:** wire S2's Nova screens to that state, step by step (Arnav directs anything that changes the look).
3. **S4.4 The two Stripes apart:** separate keys and webhooks, the wall test, the "your StratiqAI plan" vs "your Stripe revenue" wording, one explainer doc.
4. **S4.6 Competitor-study pieces:** "reading your books" counters, the read-only line under each connect button, time from invite to first numbers.
5. **S4.3 Billing:** card through Stripe Checkout, the billing webhook, our billing tables, Settings → Billing, what happens when a plan lapses. Waits for the billing account (and prices, or a working baseline).
6. **S4.5 Tests and docs:** the full onboarding journey, skip and resume, webhook tests, the billing runbook.

#### What Arnav needs to decide or provide

- The billing Stripe test account: create it yourself now (a second Stripe account in test mode), or wait for the owner.
- Prices: build against the provisional ones as a working baseline, or wait for the owner.
- Whether any onboarding screen changes from S2's preview before it's wired.

#### Arnav's words

- 24 Nov: "lets start s4 before starting S4, give me a brief of S4: what things you would need in S4 and what the goal will be". S3 closed; S4 briefed again in chat (goal, needs, order).
- 24 Nov, answered as multiple choice:
  - Billing Stripe account: **"I create it now (Recommended)"**. Arnav makes a separate Stripe account, test mode only, for StratiqAI's own billing and puts its test keys (`STRIPE_BILLING_SECRET_KEY`, `STRIPE_BILLING_PUBLISHABLE_KEY`) in `..\.secrets\local.env`.
  - Prices: **"Draft prices for now (Recommended)"**. $260 Design Partner, $280 Early Bird, $400 Standard a month, card optional, kept in one place; a **working baseline**, not the owner's sign-off (ADR-0030 stays provisional; S4.3.1 stays open).
  - Screens: **"Wire them as they are (Recommended)"**. S2's 8 Nova screens are wired as they are; Arnav can change any later.
- 24 Nov: **"keep billing part side for now and implement s4"**. This is the go for S4 without billing: S4.1, S4.2 (no card step logic), S4.4's non-billing parts, S4.6, S4.5 (no billing webhook tests). S4.3 billing is set aside until Arnav says so.

#### Done after "go"

**S4 without billing, built 24 Nov** on Arnav's "keep billing part side for now and implement s4". Branch `s4-onboarding`, [PR #402](https://github.com/ARNAV2684/StratiqAI/pull/402) (open, CI running):
- **S4.1:** `onboarding_progress` (one row per company, made by a trigger; members and staff read it, only the server writes it; audited). Step rules with 8 unit tests: plan and Stripe skippable, QuickBooks not, resume on the first unsettled step, later steps locked. The admin console shows each client's step and every step's state.
- **S4.2:** the 8 steps at `/onboarding/<step>`, S2's Nova screens wired as they are. Plan shows the team's plan (no prices) and is passed as skipped until billing. QuickBooks and Stripe are **practice connections** with a chooser (connects, fails, cancelled) until S7 and S6. Reading your books counts up to the practice company's counts in about 12 seconds (no job runner, so it works in CI). First look shows the practice numbers, labelled, then opens Nova's Wake. Members and viewers see a waiting page.
- **S4.4:** the key check, webhook secrets and import wall already existed; added `docs/architecture/two-stripes.md`.
- **S4.6:** the counters, the read-only line under each connect button, minutes from invite to first numbers on the client page.
- **S4.5:** a database test for the new table; an end-to-end test (happy path; QuickBooks fails, leave, resume, skip Stripe); the S3.6 journey updated to land on `/onboarding/welcome`; `docs/runbooks/onboarding.md`.
- Found while building: the shared "Reading your books" piece promised "we'll email you when it's ready", which doesn't exist; the app now says "you'll come back to this step" (E19).
- Locally: format, lint, typecheck and unit tests pass. The database and end-to-end tests run only in CI.

#### Left open

- **26 Nov, parked** (Arnav: "park this in S4 for now"). PR #402 stays open and unmerged. GitHub refused the merge (main needs a green CI, admins included). Two ways to merge were offered: give the two slow tests more time, or Arnav turns the protection off briefly. Arnav has the manual steps for both failing tests and checks them himself. The ~5-second slowdown on page loads is still unexplained. Until #402 merges, the onboarding table isn't in the cloud and S4 isn't on main.

- **26 Nov, CI investigation paused:** #402's same-day re-run failed the same two tests (end-to-end 17.6 min vs main's 10.2); simple page loads were about 5 s slower (website home 0.5 s → 5.6 s), cause not found. Arnav: "Leave it. I will do that" (he checks the flow himself). #402 stays open and unmerged; the CI report (playwright-report artifact, 26 Nov) is not downloaded.

- **26 Nov, PR #402 not merged:** CI failed twice on the same two older tests (founder sign-in/sign-out hits its 60-second limit; a teammate's password step doesn't move on in time). Both S4 tests pass. The whole end-to-end suite ran about twice as slow as on main (17.7 vs 8.3 minutes), even on pages S4 doesn't touch. I first called it a slow machine without checking, which was wrong (lesson E27). Next: main's own CI re-run today as a baseline. If main is slow too, it's GitHub's machines; if not, S4 slows the app and gets fixed before merging.
- **26 Nov, the baseline:** main re-run today passed, end-to-end tests 10.2 minutes. Test by test, #402's runs (both on 24 Nov afternoon) were about 1.4× slower everywhere, including the website's tests and type checking, which S4 doesn't touch, so that slowdown was the machines on that day. But the founder test uses 49 of its 60 seconds even on main today. #402's unchanged code is being run again today for a same-day comparison: if the same two tests fail, S4 is at fault and is fixed before merging.

- **S4.3 billing** (card, subscription, billing webhook, Settings → Billing, entitlement) and its tests: set aside by Arnav; needs the billing Stripe test account.
- The migration must be applied to the cloud project after merge before onboarding can be walked locally.
- "Reading your books" is a practice model until S6 and S7 bring the first-load jobs.

### S4 restarted from today's app (23 Dec 2026)

**Goal:** a new customer gets from "I set my password" to "I can see my own numbers" without our help.

#### Arnav's words

- 23 Dec: "Now first complete Onboarding part first tell me what we will be implementing here". Briefed in chat, in five parts (A to E), with the plan and card step hidden until billing is built.
- 23 Dec: **"Start part A and add this The track record in the first look, which you parked."** This is the go for part A only. It also brings back the track record in the first look (S12.8.3), which goes in part D.
- 23 Dec: **"complete all parts of onboarding process here"**. This is the go for parts B, C, D and E. CFO invites (#531) run in their own session, on his go there.

#### The parts

1. **A. Foundation:** saved steps, their rules, each client's step in the admin console.
2. **B. First screens:** welcome and company details.
3. **C. Real connections:** QuickBooks and Stripe inside onboarding; QuickBooks brings people back to onboarding.
4. **D. Real data:** live progress while the books are read; the first look with their own cash, runway and MRR, and the forecast's track record.
5. **E. Full test on beta** with a new test company.

Each part is its own pull request, on Arnav's go. The November branch (#402) is the source for the good parts and is not merged.

#### Done after "go"

- **Part A, built 23 Dec** on branch `s4-a-onboarding-foundation`: the `onboarding_progress` table with its database tests, seven step rules with unit tests (no plan step), and the step shown in the admin clients list and client page. Changes from November: no plan columns (billing isn't built), no pretend counters (the real ones are in `sync_runs`), and the server can only update rows.
- **Part B, built 23 Dec** on `s4-b-welcome-and-company`: welcome and company details, saved step by step; leaving and coming back lands on the same step. Members who can't edit see a waiting page.
- **Part C, built 23 Dec** on `s4-c-real-connections`: the real QuickBooks and Stripe buttons inside onboarding. Approved, cancelled or failed, the provider's page brings people back to the same step with the reason.
- **Part D, built 23 Dec** on `s4-d-reading-and-first-look`: live progress from the real syncs; the first look on the company's own saved run, with Nova's track record (S12.8.3's onboarding half). `/design/onboarding` now shows these real screens on practice numbers. Not built: the "your books are ready" email, which waits for the email domain.
- **Parts A to D merged 23 Dec** (#538–#541) on Arnav's "Yes, add table and merge"; the table is on the beta database as `20261223083052`.
- **Part E, walked on beta 23 Dec** by Arnav as Onboarding Test Co: invite link, password, company details, real QuickBooks and Stripe (practice accounts), reading, first look; about 9 minutes from password to finish. Every past figure equals Sandbox Co's; the forecast differs by one day of burn because the two companies are in different time zones. Not covered: the invite email and welcome email (the email domain is parked). A test company must be flagged `is_test`, or its practice Stripe rows are ignored.
