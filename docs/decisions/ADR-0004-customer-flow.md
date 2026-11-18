# ADR-0004 · Customer flow

- **Plan ID:** L3
- **Status:** Accepted
- **Date:** 18 Nov 2026
- **Decide by / confirmed in:** Locked before S0; recorded in S0.3.1

## Context

V1 needs one agreed path from a stranger on the website to a founder looking at their own numbers.

## Decision

The flow is:

1. The founder visits the main website and fills in the contact or early-access form.
2. The details land in the team's inbox and the admin console.
3. The team contacts them and closes the deal.
4. The founder gets an invite link and sets their own password.
5. Onboarding: company details, an optional card, one-click QuickBooks and one-click Stripe.
6. A "we're reading your books" screen shows during the first sync, then the dashboard with the AI CFO.

## Why

- The team closes each deal by hand, so a sales step in the middle matches how customers actually arrive.
- Invite-only keeps strangers out of a product that holds financial data.

## Consequences

- There is no public sign-up in V1.
- The website form must feed the admin console (S3, W2).
- The admin console needs leads, invites and company setup (S3).
- Each step maps to a sprint: S3 accounts and invites, S4 onboarding, S6 and S7 connectors, S9 dashboard.
