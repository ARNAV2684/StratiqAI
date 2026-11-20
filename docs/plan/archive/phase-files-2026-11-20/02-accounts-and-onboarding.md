> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/02-accounts-and-onboarding.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 2 · Accounts and onboarding (S3, S4)

Back to the [master plan](README.md).

---

## S3 · Accounts, invites and the admin console

**Goal:** your team can take a lead from the website form to a client who has set their own password and landed in the app.

**Done when (demo):**
1. A form submission creates a lead and emails the team inbox, and the lead gets an automatic reply.
2. In the admin console, a staff member marks the lead closed, converts it to a client company and sends an invite.
3. The founder opens the invite email, sets a password and lands on the onboarding welcome screen.
4. RLS tests prove one company can never read another's rows, and that staff can't see client numbers by default.

**Sections:** §3 leads; §2 builds the screens. **Depends on:** S1 (S2 for the final look).

### S3.1 · Data model for people and companies

| ID | Block | Done when |
|---|---|---|
| S3.1.1 | `DB` `companies`: name, legal name, website, stage, team size, fiscal-year start, currency (USD), timezone, test-company flag, status | Migration + types |
| S3.1.2 | `DB` `profiles` (one per login) and `memberships` (user × company × role: owner, admin, member, viewer) | Migration + types |
| S3.1.3 | `DB` `staff` (StratiqAI team, with roles: admin, sales, support) kept apart from client memberships | Migration + types |
| S3.1.4 | `DB` `leads` (from the website form: name, work email, company, stage, source, challenge, LOI interest, plan interest, status, notes) | Migration + types |
| S3.1.5 | `DB` `invites` (email, company, role, sent by, sent at, expires, accepted at, status) | Migration + types |
| S3.1.6 | `DB` `SEC` Helper functions `is_member(company_id)`, `has_role(company_id, role)`, `is_staff(role)`; RLS policies on every table above | Policies merged |
| S3.1.7 | `DB` `SEC` Audit log table (who, what, which row, when, from where) and a helper to write to it | Every write in S3 logs an event |

### S3.2 · Sign-in flows (Supabase Auth)

| ID | Block | Done when |
|---|---|---|
| S3.2.1 | `BE` Supabase Auth set up for email + password; server-side sessions in Next.js | Sign-in works locally |
| S3.2.2 | `BE` Invite: the server calls Supabase's admin invite with a redirect to "set your password"; the invite row updates | Invite email arrives in the local mail viewer |
| S3.2.3 | `FE` Set-password page (strength rules, expired-link state, "ask for a new link") | Founder sets a password and is signed in |
| S3.2.4 | `FE` Sign in, sign out, forgot password, reset password | All flows work end to end |
| S3.2.5 | `BE` Route guards: client pages need a membership; admin pages need a staff role; onboarding redirects until it's complete | Wrong roles are bounced |
| S3.2.6 | `BE` Invite teammates from Settings (owner/admin can invite members/viewers to their own company) | A second user joins the same company |

### S3.3 · Lead capture (the website form's backend)

| ID | Block | Done when |
|---|---|---|
| S3.3.1 | `BE` `POST /api/leads`: validation, honeypot plus a bot check, rate limit per IP | Spam attempts rejected; valid lead stored |
| S3.3.2 | `BE` Email to the team inbox with the lead's details and a link to the admin console | Email arrives |
| S3.3.3 | `BE` Automatic thank-you email to the lead ("we'll be in touch") | Email arrives |
| S3.3.4 | `DOC` Lead form contract (fields, errors) shared with the website lane (W2) | `docs/api/leads.md` |

### S3.4 · Admin console v0 (your team's side)

| ID | Block | Done when |
|---|---|---|
| S3.4.1 | `FE` Staff sign-in and admin layout (separate look so staff always know they're in admin) | Staff land in `/admin` |
| S3.4.2 | `FE` Leads list (new, contacted, closed-won, lost), search and filter; lead detail with notes and status changes | Statuses update and are logged |
| S3.4.3 | `FE` `BE` "Convert to client": creates the company, picks the plan, invites the founder as owner | One click from lead to invite |
| S3.4.4 | `FE` Clients list: onboarding progress per company (details, plan, QuickBooks, Stripe, first sync, first look) | Progress shows |
| S3.4.5 | `FE` Invite management: resend, cancel, see status | Works and is logged |
| S3.4.6 | `SEC` Staff never see client financial numbers by default; any break-glass access needs a reason and is logged | Policy + test |

### S3.5 · Emails

| ID | Block | Done when |
|---|---|---|
| S3.5.1 | `BE` Email templates in React Email: invite, password reset, welcome, lead alert, lead thank-you | Previews render |
| S3.5.2 | `BE` Supabase Auth sends through Resend (custom SMTP) with our templates; local uses the mail viewer | Branded auth emails |
| S3.5.3 | `DOC` Email catalogue: every email, trigger, sender, template | `docs/runbooks/emails.md` |

### S3.6 · Tests and docs

| ID | Block | Done when |
|---|---|---|
| S3.6.1 | `TEST` RLS tests: cross-company reads and writes fail; staff can't read client numbers | Tests in CI |
| S3.6.2 | `TEST` End to end: form → lead → convert → invite → set password → onboarding welcome | Playwright test green |
| S3.6.3 | `DOC` Sequence diagram for the invite flow; roles and permissions matrix | `docs/architecture/invite-flow.md`, `docs/security/roles.md` |

---

## S4 · Onboarding and billing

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
