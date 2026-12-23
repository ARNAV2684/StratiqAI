# ADR-0107 · The advisor role: a fractional CFO working for a client

- **Status:** Proposed. Taken as the recommended option during the security sprints (decision D8; Arnav, 15 Dec 2026: "Go with the recommended option which you suggest"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 15 Dec 2026
- **Plan:** security sprint SEC2.D
- **Related:** [ADR-0106](ADR-0106-several-companies-per-login.md) (a login may belong to several companies)

## Context

A fractional CFO works inside a client's books, often across several clients. The security roadmap asks for a CFO role distinct from the client's own staff, with least privilege. The three choices were: like an admin but never over the owner or billing (recommended); read-only plus Nova; or the same as an admin.

## Decision

- A fifth company role, **`advisor`**, shown as "Advisor (CFO)".
- It ranks **with an admin**: everything an admin can do (invite and manage members and viewers, edit the company's details, read its audit log, connect QuickBooks and Stripe, and everything a member does).
- It can **never** change or remove an owner, an admin or another advisor, invite an owner, admin or advisor, or change the plan, status or test flag. Billing, when built, stays owner-only.
- An admin can't change or remove an advisor either: the link between a company and its CFO is ended by the owner or the advisor (security sprint SEC2.E).

## Consequences

- The database stores `advisor` in `memberships.role` and `invites.role`; `private.role_rank` ranks it 3, with admin (migration `advisor_role`). Every existing policy then applies unchanged.
- The app's `COMPANY_ROLES`, `roleAtLeast` and labels include it.
- Tests: `supabase/tests/database/0028_advisor_role.test.sql`. The roles matrix in `docs/security/roles.md` has an Advisor column.
- SEC2.E (migration `owner_approves_advisor`, pgTAP `0030`): only the owner invites or removes an advisor; the advisor may leave; a login that already exists gets the "added to a company" email and accepts at `/accept-invites`. A CFO sees exactly the companies whose owners invited them and that they accepted: signing in joins nothing by itself.
- An advisor saves what-ifs, like an admin (Arnav, 23 Dec 2026: "Yes, CFO can save"). The database already allowed it by rank; the app's `mayDecide` had left it out.
