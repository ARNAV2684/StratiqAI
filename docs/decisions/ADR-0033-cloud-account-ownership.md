# ADR-0033 · Who owns the cloud accounts and the repo

- **Plan ID:** DEC-19
- **Status:** Open: needs the owner
- **Date:** 19 Nov 2026 (recorded)
- **Decide by / confirmed in:** S0 (owner)

## Context

The owner's Q22 answer says accounts should be company-owned, under the info@ address. Today the repo and the staging Supabase project sit on Arnav's personal account (`ARNAV2684`).

## Decision

Not decided yet. Recommendation: the company owns Supabase, Vercel, Stripe, Intuit and the domain, and we agree a repo handover plan.

## Why

- The company should hold the keys to anything that touches client data or money.
- A repo on a personal account while the company owns the rest causes handover friction (plan risk list).

## Consequences

- Until this is agreed, new company-side accounts are not created.
- `docs/runbooks/access.md` records who owns each service today.
- Production Supabase gets its own project, owned as decided here.
- S15.1.1 expects a staging project in the company organisation.

## Follow-ups

- Agree ownership and the handover with the owner ([owner-questions.md](owner-questions.md), question 5).
