# Decisions

One file per decision (ADR). Locked decisions L1–L14 are Accepted. Decisions taken during the overnight build of 19–20 Nov 2026 are marked **Provisional** until Arnav confirms them.

Back to the [docs index](../README.md).

## Contents

| ADR                                                                     | Plan ID    | Title                                                                         | Status                                                                                 |
| ----------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [ADR-0001](ADR-0001-repo-name.md)                                       | DEC-01     | Repo name                                                                     | Accepted                                                                               |
| [ADR-0002](ADR-0002-build-from-scratch.md)                              | L1         | Build from scratch                                                            | Accepted                                                                               |
| [ADR-0003](ADR-0003-product-authority.md)                               | L2         | Arnav holds product authority                                                 | Accepted                                                                               |
| [ADR-0004](ADR-0004-customer-flow.md)                                   | L3         | Customer flow                                                                 | Accepted                                                                               |
| [ADR-0005](ADR-0005-one-app-one-login.md)                               | L4         | One app with one login; the website is separate                               | Accepted                                                                               |
| [ADR-0006](ADR-0006-invite-link-own-password.md)                        | L5         | Invite link; the client sets their own password                               | Accepted                                                                               |
| [ADR-0007](ADR-0007-one-click-stripe.md)                                | L6         | One-click Stripe in V1                                                        | Accepted                                                                               |
| [ADR-0008](ADR-0008-two-stripes-separate.md)                            | L7         | Billing Stripe and data Stripe are fully separate                             | Accepted                                                                               |
| [ADR-0009](ADR-0009-six-sections.md)                                    | L8         | Six sections plus the main session                                            | Accepted                                                                               |
| [ADR-0010](ADR-0010-feels-like-home.md)                                 | L9         | "Feels like home" design rule                                                 | Accepted                                                                               |
| [ADR-0011](ADR-0011-supabase-vercel-local-first.md)                     | L10        | Supabase for data and auth, Vercel for hosting, local first                   | Accepted                                                                               |
| [ADR-0012](ADR-0012-private-repo-documented.md)                         | L11        | Private repo on Arnav's account; everything documented there                  | Accepted                                                                               |
| [ADR-0013](ADR-0013-nova-frontend-reference-only.md)                    | L12        | The Nova frontend is a reference only; the app gets a new design              | Accepted                                                                               |
| [ADR-0014](ADR-0014-engine-rules-follow-questionnaire.md)               | L13        | Engine rules follow the questionnaire answers                                 | Accepted                                                                               |
| [ADR-0015](ADR-0015-short-history-runway-and-duplicate-window.md)       | L14        | Runway under 6 months of history; 10-day duplicate window                     | Accepted                                                                               |
| [ADR-0016](ADR-0016-monorepo-tooling.md)                                | DEC-02     | Monorepo tooling: pnpm workspaces + Turborepo                                 | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0017](ADR-0017-app-framework.md)                                   | DEC-03     | App framework: Next.js App Router + TypeScript + Tailwind                     | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0018](ADR-0018-website-in-code.md)                                 | DEC-04     | Main website rebuilt in code, in the same repo                                | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0019](ADR-0019-ui-building-blocks.md)                              | DEC-05     | UI building blocks: Tailwind + Radix/shadcn-style primitives                  | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0020](ADR-0020-background-jobs-inngest.md)                         | DEC-06     | Background job runner: Inngest                                                | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0021](ADR-0021-connection-token-encryption.md)                     | DEC-07     | Connection tokens: Supabase Vault behind a "secret store" interface           | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0022](ADR-0022-stripe-one-click-method.md)                         | DEC-08     | Stripe one-click method: Connect OAuth, read-only                             | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0023](ADR-0023-billing-stripe-account.md)                          | DEC-09     | Billing gets its own Stripe test account                                      | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0024](ADR-0024-ai-models.md)                                       | DEC-10     | AI models: Claude Sonnet 5.5 for chat, Haiku 5.5 for background work          | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0025](ADR-0025-embeddings.md)                                      | DEC-11     | Embeddings for memory search                                                  | Open: decided in the S12 spike                                                         |
| [ADR-0026](ADR-0026-email-provider.md)                                  | DEC-12     | Email: Resend + React Email                                                   | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0027](ADR-0027-product-analytics.md)                               | DEC-13     | Product analytics: PostHog                                                    | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0028](ADR-0028-error-monitoring.md)                                | DEC-14     | Error monitoring: Sentry                                                      | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0029](ADR-0029-ai-cfo-name-and-voice.md)                           | DEC-15     | AI CFO name and voice                                                         | Provisional: decided autonomously 19–20 Nov; Arnav to confirm. Needs Arnav's call.     |
| [ADR-0030](ADR-0030-plans-and-prices.md)                                | DEC-16     | Plans and prices; card at onboarding                                          | Provisional: decided autonomously 19–20 Nov; Arnav to confirm; awaiting owner sign-off |
| [ADR-0031](ADR-0031-domains.md)                                         | DEC-17     | Domains: stratiqai.ai and app.stratiqai.ai                                    | Open: needs the owner                                                                  |
| [ADR-0032](ADR-0032-no-csv-upload.md)                                   | DEC-18     | No CSV upload in V1                                                           | Provisional: decided autonomously 19–20 Nov; Arnav to confirm.                         |
| [ADR-0033](ADR-0033-cloud-account-ownership.md)                         | DEC-19     | Who owns the cloud accounts and the repo                                      | Open: needs the owner                                                                  |
| [ADR-0034](ADR-0034-metric-source-map-open-items.md)                    | DEC-20     | Open Metric Source Map items                                                  | Provisional (each item decided in S5)                                                  |
| [ADR-0070](ADR-0070-connectors-as-a-library-with-storage-interfaces.md) | S6, S7     | Connectors are a library with storage interfaces                              | Provisional                                                                            |
| [ADR-0071](ADR-0071-oauth-state-and-account-ids.md)                     | S6.1, S7.1 | OAuth state is signed and expiring; account IDs live only in the secret store | Provisional                                                                            |
| [ADR-0072](ADR-0072-stripe-data-client-guards.md)                       | S6.2.1     | The Stripe data client is GET-only and test-key-only, with no switch          | Provisional                                                                            |

ADR-0035 onwards are reserved for the per-item Metric Source Map decisions, added in S5.

## Related files

- [Questions for the owner](owner-questions.md): the 11 questions for the call on Friday 20 Nov 2026, with the default used meanwhile.
- Spike reports live in `spikes/`.

## Spike reports

- [S0.5.1 · Stripe one-click](spikes/S0.5.1-stripe-one-click.md)
- [S0.5.2 and S0.5.4 · QuickBooks (blocked, with a plan)](spikes/S0.5.2-and-S0.5.4-quickbooks.md)
- [S0.5.3 · Stripe history](spikes/S0.5.3-stripe-history.md)
- [S0.5.5 · Stripe sandbox inventory](spikes/S0.5.5-stripe-sandbox-inventory.md)
