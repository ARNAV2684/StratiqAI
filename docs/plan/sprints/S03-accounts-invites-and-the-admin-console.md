> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S03-accounts-invites-and-the-admin-console.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S3 · Accounts, invites and the admin console

[Master plan](../README.md) · [All sprints](README.md) · previous: [S2](S02-the-frontend-nova-based-directed-by-arnav.md) · next: [S4](S04-onboarding-and-billing.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Logins and the path from a lead to a client: the website form saves a lead, your team sees it in the admin console, sends an invite, and the founder sets their own password and lands in the app. Plus the emails for all of this.

## Where it stands (23 Nov 2026)

S3.1–S3.4 done (with security fixes in stabilization). S3.5 emails and S3.6 tests and docs not started. **Started in the walk on 23 Nov:** briefed at the end of this page; S3.5 and S3.6 built and merged (PRs #400, #401). Every S3 block is built; left open: Arnav's dashboard steps for the cloud emails, TEAM_INBOX, and a real sending domain. **Closed on 24 Nov** (Arnav: "lets start s4"), with the left-open items below carried.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S1](S01-skeleton-that-runs.md) |
| **Needs from outside** | A Resend account for real emails (S3.5). |
| **Sprints that need this one** | [S4](S04-onboarding-and-billing.md), [S13](S13-watch-action-required-and-the-morning-email.md), [S14](S14-hardening-and-trust.md), [W2](W2-build-the-new-site.md) |
| **Note** | Needs S2 only for the final look of its screens. |

## The plan: goal, demo, chunks and blocks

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

## The walk: briefing, Arnav's words, what was done

### S3 · Accounts, invites and the admin console — briefing (23 Nov 2026)

**Started on Arnav's words (23 Nov):** "lets start s3 and I have put resend key is env".

#### In one line

Make the whole road from a website visitor to a signed-in client work for real, with real emails, and prove it with tests.

#### What this sprint delivers

At the end: a founder fills in the early-access form, the team gets an email, the founder gets a thank-you, your team converts them in the admin console, the founder gets a real invite email in StratiqAI's look, sets a password and lands in the app. Tests prove each company only ever sees its own data.

#### What is already built (S3.1–S3.4, merged #308, #364, #367, #375; security fixes #374)

- **People and companies (S3.1):** companies, logins, roles (owner, admin, member, viewer), the StratiqAI team kept apart, leads, invites, an audit log, and database rules so one company can't read another's rows.
- **Sign-in (S3.2):** sign in, sign out, forgot and reset password, set your password from an invite, page guards, and inviting a teammate from Settings.
- **The form's backend (S3.3):** the early-access form saves a lead, blocks bots and floods, and writes two emails (team alert and thank-you).
- **Admin console (S3.4):** leads list and detail, "convert to client", clients' onboarding progress, invites (resend, cancel), and a logged "break-glass" step before staff can see a client's numbers. Restyled in Nova's look in S2 (P2).

#### Flaws and loose ends found today (each with a recommended fix)

1. **No email has ever left the building.** Locally every email prints to the log; the cloud database sends sign-in emails with Supabase's built-in sender (a few per hour, plain look, not our templates). *Fix: S3.5.*
2. **The new Resend key will fail as soon as it is used.** The sender address is `…@stratiqai.local`, a made-up address. Resend only sends from a domain whose DNS records you've added. *Fix: pick a sender domain (question below).*
3. **The key can only send.** It can't list or check domains, which is safer; it just means domain checks are done in Resend's dashboard, not by Claude.
4. **Only two of the five emails exist** (team alert, thank-you). Invite and password reset are plain HTML in the database settings; there is no welcome email. *Fix: S3.5.1.*
5. **The full road isn't tested as one journey.** The pieces have tests (the database rules: 7 test files; invite a teammate; sign in), but no single test runs form → lead → convert → invite → set password → welcome. *Fix: S3.6.2.*
6. **Two docs missing:** the invite-flow diagram and the roles table (who can do what). The emails catalogue is missing too. *Fix: S3.6.3 and S3.5.3.*

#### How S3.5 and S3.6 will be built, in order

1. **Sender domain** set up in Resend (DNS records added by whoever holds the domain).
2. **S3.5.1** the five emails in StratiqAI's look (Nova's colours): invite, password reset, welcome, lead alert, lead thank-you. Previews you can open.
3. **S3.5.2** the cloud database sends its sign-in emails through Resend with our templates.
4. **S3.5.3** the emails catalogue (every email, when it goes, from whom).
5. **S3.6.1** fill any gaps in the database-rule tests (most exist).
6. **S3.6.2** the one end-to-end journey test.
7. **S3.6.3** the invite-flow diagram and the roles table.

#### What Arnav needs to decide or provide

- Which address the emails come from (needs a domain with DNS access).
- How the emails look: shown to you before they're built (frontend rule).

#### Arnav's words

- 23 Nov, sender address: **"Test sender for now (Recommended)"**. Resend's test address, which delivers only to Arnav's own Resend login email; switch to the real domain later.
- 23 Nov, S2's open items: **"Do them before S3"**. S3 waits while Arnav runs S2's manual test list (and the founder test). No S3 block is built until he's done and says "go".
- 23 Nov, later: **"park these checks and start sprint 3"**. S2's checks are parked; S3 starts with S3.5.1, the emails' look, which Arnav directs before anything is built.
- 23 Nov, the emails' look (S3.5.1), after seeing today's four emails running (old grey look for the two form emails; bare text for invite and reset; no welcome email):
  - Look: **"Nova's look (Recommended)"**: Nova's paper background, colours and font feel, the StratiqAI name with a small Nova orb, one blue button.
  - Signed by: **"The StratiqAI team (Recommended)"**. Nova speaks only about the numbers, later (the morning email, S13).
  - Welcome email: **"After setting a password (Recommended)"**: right after the first sign-in, 'you're in, here's what happens next'.
  - Not built yet: waits for "go".
- Note for the S2 test list: with the Resend key set and the made-up sender, the early-access form still saves the lead; only its two emails fail (logged in the server output). Expected until S3.5.

#### Done after "go"

**S3.5 built on Arnav's "go" (23 Nov)**, branch `s3-5-emails`, [PR #400](https://github.com/ARNAV2684/StratiqAI/pull/400), **merged 23 Nov** after CI passed (Arnav: "Yes, merge when green"):
- **S3.5.1:** all five emails share one frame in Nova's look (Paper colours, the StratiqAI name with a small Nova orb drawn as a circle, one blue button), signed "The StratiqAI team". New: invite, password reset, welcome. Restyled: lead alert, lead thank-you. The welcome goes right after an invite's password is set: the owner gets "what happens next" (connect QuickBooks and Stripe, Nova checks the books, how long the money lasts); a teammate gets a shorter note. A failed email never blocks sign-in. Every email at `localhost:3000/design/emails`.
- **S3.5.2:** the database's invite and reset files are generated from the same templates (`pnpm email:auth-templates`); a test fails if they drift. `pnpm dev` now says when emails go through Resend. Locally `.env.local` sends from Resend's test address (`StratiqAI <onboarding@resend.dev>`, not in the repo).
- **S3.5.3:** the email list, with when each goes and who sends it, plus the cloud dashboard steps: `docs/runbooks/emails.md`.
- Checks: format, lint, typecheck and unit tests pass locally. gitleaks not run locally (Docker off); CI runs it.


#### S3.6 explained (23 Nov, Arnav: "Explain and start S3.6.")

What exists today:
- **Database rules (S3.6.1):** 7 test files, about 127 checks: one company can't read, change or join another's rows; staff see no client numbers without a logged break-glass; the audit log can't be edited; invites and lead conversion are safe. Each table is tested by name.
- **End-to-end pieces (S3.6.2):** the website form reaching the admin console with both emails; an owner inviting a teammate who sets a password and joins; first sign-in showing Wake. No single test walks the founder's whole road.
- **Docs (S3.6.3):** `docs/architecture/accounts-data-model.md` exists; the invite-flow diagram and the roles table don't.

What S3.6 adds, in order:
1. **S3.6.1, one sweeping safety test:** for every table that holds a company's rows, today's and any added later, a founder of company A sees none of company B's rows and can't write them. A new table that forgets its rule fails CI automatically.
2. **S3.6.2, the founder's whole road as one test:** a visitor sends the early-access form → the lead shows in the admin console → staff click "Convert to client" → the founder's invite email arrives → they set a password → the welcome email arrives → they land on the onboarding welcome page. It runs in CI only (it creates logins).
3. **S3.6.3, two docs:** the invite flow as a diagram (who does what, which email goes when) and the roles table (owner, admin, member, viewer, and staff admin, sales, support: who can do what).

Nothing for Arnav to decide; no screens change. Waits for "go".

**S3.6 built on Arnav's "go" (23 Nov)**, branch `s3-6-tests-docs`, [PR #401](https://github.com/ARNAV2684/StratiqAI/pull/401), **merged 23 Nov** after CI passed, both new tests included (Arnav: "Yes, merge when green"):
- **S3.6.1:** `supabase/tests/database/0011_every_company_table.test.sql`. It finds every company table itself; Acme's owner and viewer, Globex's owner and a signed-out visitor can't read, change or delete the other company's rows. A new table with no test row fails and is named.
- **S3.6.2:** `e2e/s3-founder-journey.spec.ts`. The founder's whole road in one CI test: form → thank-you and team alert → staff convert → invite → set password → onboarding welcome page → welcome email.
- **S3.6.3:** `docs/architecture/invite-flow.md` (the diagram, what can go wrong, where the code is) and `docs/security/roles.md` (who can do what, checked against the database rules).
- Locally: format, lint, typecheck pass. The two new tests ran and passed in CI.

#### Left open

- 23–24 Nov: a test welcome email to arug2004@gmail.com was refused by Resend ("You can only send testing emails to your own email address (info@stratiqai.ai)"); on Arnav's word it was sent to info@stratiqai.ai instead and Resend accepted it. Arnav checks that inbox. Small flaw found: when Resend refuses, our log keeps only the code (403), not Resend's reason.

- **Arnav, in the Supabase dashboard (S3.5.2):** turn on custom SMTP through Resend and paste the two templates (steps in `docs/runbooks/emails.md`). Claude doesn't paste keys.
- **Arnav, in `.env.local`:** set `TEAM_INBOX` to the email you log in to Resend with; until then the lead alert fails (the lead is still saved).
- The test sender reaches only that one address; real founders get emails once a domain (likely `stratiqai.ai`, the owner's DNS) is verified in Resend.
