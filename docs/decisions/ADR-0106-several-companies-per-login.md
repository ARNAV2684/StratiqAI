# ADR-0106 · A login may belong to several companies

- **Status:** Proposed. Taken as the recommended option during the security sprints (decision D2; Arnav, 15 Dec 2026: "Go with the recommended option which you suggest"). It becomes Accepted only on his word in chat, quoted here.
- **Date:** 15 Dec 2026
- **Plan:** security sprint SEC2 (chunk A: the database; B: the active company; C: the switcher; D: the advisor role; E: inviting an existing login)
- **Supersedes:** [ADR-0060](ADR-0060-auth-links-and-sessions.md) point 8 (one company per login, Arnav's answer of 19 Nov 2026). The rest of ADR-0060 stands.

## Context

A fractional CFO looks after several clients. With one company per login, the CFO channel can't use the product at all: a CFO would need a separate login and email address for every client. The security roadmap (8 Dec 2026) makes "CFO with several clients" a must-have before real data, and notes the database already allowed several memberships per person; only the invite step enforced one.

## Decision

- A login may hold memberships in several companies, each with its own role.
- **Each company stays its own tenant.** Row-level security already checks membership and role per company, so a person in Acme and Globex sees both, nothing of a third company, and in each company only what that company's role allows.
- **A company's invite is its approval.** Accepting invites joins every company that invited the login. Only the company's owner or admin (or StratiqAI staff converting a lead) can create an invite; the invitee never can.
- **Leaving a company ends it at once.** Removing a membership cuts off that company's data on the next request; the other companies are untouched.
- Plan slots and billing never grant access (chunk F).

## Consequences

- `public.accept_invites_for` accepts every open invite, once per company, and no longer cancels invites from a second company (migration `several_companies_per_login`).
- The app must know which company a request is for: chunk B adds an active company, chosen by the person and checked by the server against their live memberships on every request, never trusted from the browser.
- Tests: `supabase/tests/database/0027_several_companies.test.sql` (one person in two companies, roles per company, a third company unseen, leaving one company) and the updated section 3 of `0010`.
