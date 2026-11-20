> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S01-skeleton-that-runs.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S1 · Skeleton that runs

[Master plan](../README.md) · [All sprints](README.md) · previous: [S0](S00-home-base.md) · next: [S2](S02-the-frontend-nova-based-directed-by-arnav.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S1.md` (written during the walk)

## In simple words

A skeleton of the whole product that starts with one command: the code layout (monorepo), the database connection, background jobs, emails, automatic quality checks (CI) and empty shells for the app and the website.

## Where it stands (20 Nov 2026)

Done. Since 19 Nov the app uses the cloud Supabase project StratiqAI; only CI uses a throwaway local database. The lane chunks S1.7–S1.10 were retired in stabilization.

**Three things in the plan below work differently today:**
- the database is the cloud project, not "local Supabase";
- emails are printed in the app's log, not caught by an "email catcher" (CI still has one);
- webhook routes are tested with locally signed test events, not "Stripe CLI forwarding", because the CLI would write to the read-only sandbox.

Briefed on 20 Nov: [`../briefings/S1.md`](../briefings/S1.md). Checked live that day: `pnpm health` all up.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S0](S00-home-base.md) |
| **Needs from outside** | None. |
| **Sprints that need this one** | [S2](S02-the-frontend-nova-based-directed-by-arnav.md), [S3](S03-accounts-invites-and-the-admin-console.md) |

## The plan: goal, demo, chunks and blocks

**Goal:** one command (`pnpm dev`) starts the whole product locally: client app, website shell, local Supabase, email catcher, job runner and Stripe webhook forwarders. Tests and CI guard the door from the first commit.

**Done when (demo):**
- From a fresh clone, following `docs/runbooks/local-setup.md` brings everything up in under 15 minutes.
- `/health` shows every local service as up.
- CI is green on `main` and required on every PR.

**Sections:** Main session leads; §2 and §3 join. **Depends on:** S0 (repo; DEC-02, 03, 05, 06).

### S1.1 · Monorepo

| ID | Block | Done when |
|---|---|---|
| S1.1.1 | pnpm workspaces + Turborepo; Node LTS pinned (`.nvmrc`); strict shared TypeScript config | `pnpm install && pnpm build` passes |
| S1.1.2 | `apps/app`: Next.js App Router + TS + Tailwind; route groups `(auth)`, `(onboarding)`, `(app)`, `admin`, `api` | Each group renders a placeholder |
| S1.1.3 | `apps/web`: website shell (if DEC-04 = code) | Renders a placeholder home |
| S1.1.4 | Packages `ui`, `db`, `connectors`, `billing`, `engine`, `ai`, `jobs`, `config`, each with an index and one test | `pnpm test` runs all |
| S1.1.5 | Import walls: `billing` can't import `connectors/stripe-data` and vice versa; `engine` can't import any I/O | A lint test fails if a wall is crossed |
| S1.1.6 | Shared ESLint and Prettier, path aliases, scripts: `dev`, `build`, `test`, `typecheck`, `lint`, `format` | All scripts run from the root |

### S1.2 · Supabase local

| ID | Block | Done when |
|---|---|---|
| S1.2.1 | `supabase init`; local stack in Docker; ports documented | `supabase start` works |
| S1.2.2 | `DB` Migration 0001: extensions (`pgcrypto`, `vector`, plus `pg_cron` if DEC-06 needs it), schema naming convention per area | Migration applies cleanly |
| S1.2.3 | `DB` `SEC` RLS-on-by-default rule plus a check script that fails if any table lacks RLS | Check runs in CI |
| S1.2.4 | Generated database types into `packages/db` (script) | Types regenerate with one command |
| S1.2.5 | Seed script skeleton (the practice company arrives in S5) | `supabase db reset` seeds without errors |
| S1.2.6 | `DB` Database test runner for RLS policies (pgTAP or SQL tests) | One sample policy test passes |

### S1.3 · Local services

| ID | Block | Done when |
|---|---|---|
| S1.3.1 | Email catcher (Supabase's local mail viewer) wired for auth and app emails | A test email shows in the viewer |
| S1.3.2 | Job runner dev server (DEC-06) with one scheduled hello-world job | The job runs on schedule locally |
| S1.3.3 | Stripe CLI forwarding to **two separate** webhook routes: `/api/webhooks/billing` and `/api/webhooks/stripe-data` | Test events reach both routes |
| S1.3.4 | `.env.example` with every variable grouped and commented (no values); environment validated at startup | The app refuses to start with a missing variable and names it |
| S1.3.5 | `pnpm dev` starts everything; `/health` shows each service | One command, all green |

### S1.4 · Quality gates

| ID | Block | Done when |
|---|---|---|
| S1.4.1 | `TEST` Vitest in every package | `pnpm test` green |
| S1.4.2 | `TEST` Playwright with one smoke test (app loads, website loads) | Runs locally and in CI |
| S1.4.3 | GitHub Actions: install, typecheck, lint, test, build, RLS check, migration check | Required on PRs |
| S1.4.4 | `SEC` Pre-commit: lint-staged + secret scanner (gitleaks) | A fake key is blocked from committing |
| S1.4.5 | Conventional Commits check; `CHANGELOG.md` started | Bad commit messages are refused |

### S1.5 · Shells

| ID | Block | Done when |
|---|---|---|
| S1.5.1 | `FE` App shell placeholder (sidebar and top-bar slots), auth pages, admin placeholder | Navigable locally |
| S1.5.2 | `FE` Website placeholder home | Renders |
| S1.5.3 | `FE` Design tokens v0 as CSS variables (real values arrive in S2) | Components read the tokens |
| S1.5.4 | Error monitoring (DEC-14) and analytics (DEC-13) wired but off in local by default | A test error appears when switched on |

### S1.6 · Docs

| ID | Block | Done when |
|---|---|---|
| S1.6.1 | `DOC` `docs/runbooks/local-setup.md`, tested by a fresh clone | Someone else could follow it |
| S1.6.2 | `DOC` `docs/architecture/overview.md`: system map and repo map | File in repo |
| S1.6.3 | `DOC` ADRs for the stack choices | ADRs merged |
