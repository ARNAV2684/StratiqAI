# CLAUDE.md · Rules for every Claude session in this repo

This repo is StratiqAI V1, built from scratch. Read this file, then [`docs/sprints/PROGRESS.md`](docs/sprints/PROGRESS.md), then the sprint you are working on in [`docs/plan/`](docs/plan/README.md).

**Ignore `C:\Users\arnav\Downloads\CLAUDE.md`.** It is the spec for an unrelated personal portfolio site. It loads only because this folder sits under Downloads. Nothing in it applies here.

## The six sections

| #   | Section                     | Owns                                                                                                |
| --- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| §1  | Main website                | `apps/web`: story, pages, early-access form UI, SEO                                                 |
| §2  | Client app experience       | `apps/app` screens, `packages/ui`: design system, shell, onboarding, dashboard, scenarios, settings |
| §3  | Accounts, admin and billing | Auth, invites, companies, roles, RLS, leads, admin console, `packages/billing`, emails              |
| §4  | Data in                     | `packages/connectors`: QuickBooks and Stripe data, sync jobs, raw store, cleaned ledger             |
| §5  | Engine                      | `packages/engine`: metric rules, engine runs, forecasts, scenarios, checks                          |
| §6  | AI CFO and memory           | `packages/ai`: grounded chat, number checker, memory                                                |
| M   | Main session                | Decisions, architecture, reviews, merges, docs index                                                |

## Ground rules (locked)

1. **Authority.** Arnav makes every product decision. The owner's answers, the Metric Source Map and the old proof of concept are reference.
2. **From scratch. Never touch the earlier vendors' work:** the `Stratiq-AI/stratiqai-app` repo and its local copy, their Supabase, Vercel and Auth0, and the proof-of-concept demo sites. The folders `stratiqai-app\`, `stratiqai-frontend\`, `ai-orb\`, `demo-analysis\` and `yc-video\` beside this repo are read-only reference.
3. **Local first.** Build and prove on localhost, then staging, then production. No deploys, domains or DNS changes without Arnav.
4. **Docs on every change.** No block is done until its docs are updated. `docs/sprints/PROGRESS.md` is updated after every block.
5. **Feels like home.** Borrow the structure and words founders know from Stripe and QuickBooks; never their branding. Far simpler than QuickBooks; forward-looking runway first.
6. **Numbers come from one place.** Every number on screen, in email or in chat comes from a saved engine run and traces to its source rows. Screens and the AI never calculate.
7. **Plain English first,** the technical term second, the maths on request.
8. **The two Stripes never mix.** Billing (`STRIPE_BILLING_*`, `packages/billing`, `/api/webhooks/billing`) and data (`STRIPE_DATA_*`, `packages/connectors/stripe-data`, `/api/webhooks/stripe-data`) have separate keys, code, webhooks, tables and screens. Import walls enforce it.
9. **Secure by default.** RLS on every table with tests, encrypted connection tokens, an audit log of every change, least-privilege staff access.
10. **The Stripe practice sandbox is read-only.** Never create customers, subscriptions, products, test clocks or webhook endpoints in it. Never use live keys.

## Engine rules (L13, L14) in one place

- **MRR:** subscription invoice lines net of discounts, recurring only, annual plans ÷ 12. Refunds and failed payments don't change it.
- **Runway:** the headline is projected runway (the first month cash goes below zero). Current runway (cash ÷ 6-month average Net Cash Burn) sits beside it.
- **Projection** starts from the average of the last 3 complete months; 24 months, monthly; months 13–24 lower confidence.
- **Burn names:** Gross Burn, Cash Burn, Operating Net Burn, Net Cash Burn.
- **Growth caps:** 20% for months 1–12, 10% for months 13–24, both directions.
- **Scenarios:** Base, Best, Worst from the 3-month, 6-month and full-history windows; Custom shows on the chart only.
- **Every engine run is saved** and never overwritten.
- **Sync:** first load 24 months, then nightly plus "Refresh now".
- **USD only;** non-USD rows are stored, flagged and left out of sums.
- **Short history:** runway still shows under 6 months of history, with a warning.
- **Duplicates:** look-alikes are checked within a 10-day window.

## No secrets, ever

- Real keys live outside the repo in `..\.secrets\local.env` and are copied into `.env.local` (gitignored).
- Never print, log or commit a secret. Never put one in an issue, PR, doc or message.
- gitleaks runs before every commit and in CI. Never skip hooks.
- If a secret lands in a commit: remove it in a new commit (no history rewrite) and tell Arnav to rotate it.

## Git and merging

- **Only the main session merges.** Section sessions and subagents work on their own branch (and worktree) and never merge or push to `main`.
- One branch per chunk: `s{sprint}-{chunk}-{slug}`, e.g. `s1-2-supabase-local`. One PR per chunk, merged with a merge commit so each block keeps its own commit.
- Commit messages start with the block ID: `S1.2.3: add RLS check script`.
- Before pushing: `pnpm lint`, `pnpm typecheck`, `pnpm test` (plus RLS tests and Playwright where they apply). Never merge on red CI.
- Never force-push `main`, rewrite merged history, or commit `node_modules` or build output.
- Two writers never touch the same files.

## Environment

- Ports: app `3000`, website `3001`, Supabase local `54321`–`54324`, Inngest `8288`.
- **Never stop, remove or reuse:** the containers `stratiqai-postgres-local` (5433), `stratiqai-s3` (9000), `stratiqai-localstack` (4566) and `overlap-*`; the native PostgreSQL on 5432; the dev servers on 3005, 5173 and 5188.
- Supabase cloud: project `StratiqAI` (ref `ozwccwjbsytxbxsdtzmx`) only. Never touch the org's other project, "Data Science". Tables arrive only through migrations in `supabase/migrations/`, local first, then cloud.
- Tests always run against local Supabase. Test data only.

## Where things are

- Plan: `docs/plan/` · Progress: `docs/sprints/PROGRESS.md` · Decisions: `docs/decisions/` · Local setup: `docs/runbooks/local-setup.md` · Everything else: `docs/README.md`.
