# Architecture overview

## System map

```
                 ┌──────────────────────── apps/web (3001) ───────────────────────┐
 Founder ───────►│ Main website: story, pricing, early-access form                │
                 └───────────────────────────┬─────────────────────────────────────┘
                                             │ POST /api/leads
                 ┌───────────────────────────▼──────── apps/app (3000) ───────────┐
 Founder ───────►│ (auth) → (onboarding) → (app) dashboard + Ask (AI CFO)         │
 Staff ─────────►│ admin console                                                  │
                 │ api/: leads, connect/*, webhooks/billing, webhooks/stripe-data, │
                 │       inngest, health                                           │
                 └───────┬───────────────────────────────┬────────────────────────┘
                         │                               │
            ┌────────────▼───────────┐       ┌───────────▼────────────┐
            │ Supabase               │       │ Inngest (jobs)          │
            │ Postgres + RLS, Auth,  │◄──────│ sync, engine runs,      │
            │ pgvector, Vault        │       │ checks, emails          │
            └────────────▲───────────┘       └───────────┬────────────┘
                         │                               │
   QuickBooks ──┐        │                               │
                ├─► connectors ─► raw copy ─► cleaned ledger ─► engine run (saved) ─┬─► dashboard
   Stripe data ─┘                                                                  ├─► AI CFO
                                                                                   └─► Action required, email
   Stripe billing (separate account and keys) ─► billing_ tables ─► who has an active plan
```

## How data moves

1. **Connectors** read QuickBooks and the client's Stripe: a first load of 24 months, then nightly plus "Refresh now".
2. Every API object is stored **exactly as received** in the raw store, then mapped into cleaned tables. Never the other way round.
3. The **engine** (pure TypeScript, no I/O) turns cleaned rows into one **saved run**. Runs are never overwritten.
4. The **dashboard, the AI CFO, Action required and the emails all read the same saved run.** Screens and the AI never calculate.
5. **Billing** (StratiqAI charging the client) is a separate Stripe account, separate keys, code, webhook route and tables.

## Repo map

```
apps/
  app/          client app (Next.js App Router): (auth) (onboarding) (app) admin api/
  web/          main website (Next.js)
packages/
  ui/           design system: tokens, components, charts
  db/           generated Supabase types, typed queries
  connectors/   quickbooks/ and stripe-data/ (reading client data)
  billing/      StratiqAI's own billing
  engine/       pure metric rules, no I/O
  ai/           AI CFO pipeline, tools, number checker, memory
  jobs/         Inngest functions
  email/        email adapters (mail catcher now, Resend when its key is set)
  config/       shared tsconfig, ESLint, the import-wall checker
supabase/       config, migrations, seed, database tests
e2e/            Playwright tests
scripts/        dev, setup-env, health, db, gh, hooks, webhooks, stripe
docs/           everything documented
```

## Walls the build enforces

| Wall                                                                     | Why                                                               | How                                                                                                         |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `billing` never imports `connectors`, and the reverse                    | The two Stripes never mix (L7)                                    | `scripts/check-import-walls.mjs`, part of `pnpm lint`; each side may only name its own `STRIPE_*` variables |
| `engine` imports nothing but its own files                               | Numbers must be reproducible and testable against the answer key  | Same checker: no Node built-ins, network, database, environment or clock                                    |
| Billing code never creates access, and access code never looks at a plan | Paying opens nobody's data; only an accepted invite does (SEC2.F) | Same checker, plus the database test `0031`                                                                 |
| `packages/*` never import `apps/*`                                       | Keeps packages reusable                                           | Same checker                                                                                                |
| Every table has RLS                                                      | One company can never read another's rows                         | An event trigger switches RLS on; `pnpm db:check-rls` and the database tests prove it                       |
| No secret reaches git                                                    | Keys stay private                                                 | Pre-commit scanner, gitleaks in CI                                                                          |

## Stack

| Layer                 | Choice                                                   | ADR                                                                                                                                |
| --------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Repo                  | pnpm workspaces + Turborepo                              | [ADR-0016](../decisions/ADR-0016-monorepo-tooling.md)                                                                              |
| Apps                  | Next.js 16 (App Router), TypeScript strict, Tailwind 4   | [ADR-0017](../decisions/ADR-0017-app-framework.md), [ADR-0018](../decisions/ADR-0018-website-in-code.md)                           |
| UI                    | Own design system on Radix-style primitives              | [ADR-0019](../decisions/ADR-0019-ui-building-blocks.md)                                                                            |
| Data, auth            | Supabase (Postgres 17, Auth, RLS, pgvector, Vault)       | [ADR-0011](../decisions/ADR-0011-supabase-vercel-local-first.md), [ADR-0021](../decisions/ADR-0021-connection-token-encryption.md) |
| Jobs                  | Inngest                                                  | [ADR-0020](../decisions/ADR-0020-background-jobs-inngest.md)                                                                       |
| AI                    | Claude Sonnet 5.5 and Haiku 5.5 behind a model interface | [ADR-0024](../decisions/ADR-0024-ai-models.md)                                                                                     |
| Email                 | Resend behind an adapter; mail catcher locally           | [ADR-0026](../decisions/ADR-0026-email-provider.md)                                                                                |
| Monitoring, analytics | Sentry, PostHog; both off until their keys exist         | [ADR-0028](../decisions/ADR-0028-error-monitoring.md), [ADR-0027](../decisions/ADR-0027-product-analytics.md)                      |
| Tests                 | Vitest, pgTAP, Playwright                                | this page                                                                                                                          |

## Environments

| Environment | Where                                                                                                                                                                            | Status        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Local       | This laptop runs the code: Next.js dev servers and the Inngest dev server. The database is the cloud project `StratiqAI` (since 19 Nov 2026). Supabase in Docker runs only in CI | Running       |
| Staging     | Supabase cloud project `StratiqAI` gets every migration; hosting arrives in S15                                                                                                  | Database only |
| Production  | Its own Supabase project and Vercel project, company-owned                                                                                                                       | S16           |
