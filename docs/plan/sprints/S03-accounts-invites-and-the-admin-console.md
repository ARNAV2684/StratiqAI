> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S03-accounts-invites-and-the-admin-console.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S3 · Accounts, invites and the admin console

[Master plan](../README.md) · [All sprints](README.md) · previous: [S2](S02-the-frontend-nova-based-directed-by-arnav.md) · next: [S4](S04-onboarding-and-billing.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Logins and the path from a lead to a client: the website form saves a lead, your team sees it in the admin console, sends an invite, and the founder sets their own password and lands in the app. Plus the emails for all of this.

## Where it stands (20 Nov 2026)

S3.1–S3.4 done (with security fixes in stabilization). S3.5 emails and S3.6 tests and docs not started.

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
