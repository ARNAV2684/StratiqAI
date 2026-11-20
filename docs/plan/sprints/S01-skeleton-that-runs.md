> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S01-skeleton-that-runs.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S1 · Skeleton that runs

[Master plan](../README.md) · [All sprints](README.md) · previous: [S0](S00-home-base.md) · next: [S2](S02-the-frontend-nova-based-directed-by-arnav.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

A skeleton of the whole product that starts with one command: the code layout (monorepo), the database connection, background jobs, emails, automatic quality checks (CI) and empty shells for the app and the website.

## Where it stands (20 Nov 2026)

Done. Since 19 Nov the app uses the cloud Supabase project StratiqAI; only CI uses a throwaway local database. The lane chunks S1.7–S1.10 were retired in stabilization.

**Three things in the plan below work differently today:**
- the database is the cloud project, not "local Supabase";
- emails are printed in the app's log, not caught by an "email catcher" (CI still has one);
- webhook routes are tested with locally signed test events, not "Stripe CLI forwarding", because the CLI would write to the read-only sandbox.

Briefed on 20 Nov: [the walk section at the end of this page](#the-walk-briefing-arnavs-words-what-was-done). Checked live that day: `pnpm health` all up.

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

---

## The walk: briefing, Arnav's words, what was done

> Since 21 Nov 2026 each sprint has one file, this page (Arnav: "There will be one MD per sprint. S02 is the main MD, and the same goes for later-on sprints."). This section was `briefings/S1.md` until then; the old file is kept in [`../archive/briefings-2026-11-21/`](../archive/briefings-2026-11-21/).

Written 20 Nov 2026, from S1's page, the sprint log `docs/sprints/S1.md`, the repo (`main` at `63b9195`) and a live check on this laptop that day.

### In one line

S1 built the empty-but-working frame of the product. **One command (`pnpm dev`) starts the app, the website and the job runner on your laptop**, connected to the cloud database, and a robot checks every change before it can land. It is **done**, and the live check on 20 Nov passed. Four small things are out of date in the docs.

### What this sprint was meant to do (simple words)

Before any real feature, build the frame everything else hangs on:
1. **One repo, several parts:** the client app, the website and shared building blocks, kept in one place.
2. **A database with safety rules** from day one: each company only ever sees its own data.
3. **The background machinery:** a job runner for long tasks (like nightly syncs), email, and two separate "doors" for messages from Stripe.
4. **Automatic quality checks:** every change is tested, linted and scanned for secrets before it reaches `main`.
5. **Empty shells** of the app and the website, so later sprints have somewhere to put screens.
6. **A setup guide** so anyone can start it on a fresh machine.

S1 needs S0 (done). **S2 (the frontend) and S3 (accounts) need it.** S1 needs nothing from outside.

### What was built (and where to see it)

| Chunk | What exists | Where |
|---|---|---|
| **S1.1** One repo, several parts (monorepo) | Two apps: the client app (`apps/app`) and the website (`apps/web`), both Next.js 16. Seven shared packages on `main`: `ui`, `db`, `billing`, `engine`, `email`, `jobs`, `config`. Two more (`connectors`, `ai`) wait on parked branches until S6 and S11. "Import walls" stop parts that must never mix from touching each other | `apps/`, `packages/` |
| **S1.2** The database | 13 numbered change files (migrations). Row-level security on every table, with a check that fails if one is missing. Database tests. Generated types. Test logins that exist only on CI's throwaway database. **Since 19 Nov the app uses the cloud project `StratiqAI`**; the Docker database runs only in CI | `supabase/`, `docs/runbooks/supabase.md` |
| **S1.3** The background machinery | The job runner (Inngest) on port 8288. Email that is printed in the app's log locally (Resend comes in S3.5). Two separate Stripe webhook routes, each checking its own signature. A list of every setting (`.env.example`), and the app refuses to start if one is missing. `pnpm dev`, and a `/health` page | `scripts/dev.mjs`, `localhost:3000/health` |
| **S1.4** Automatic checks | Unit tests in every package (Vitest), browser tests (Playwright, 7 test files). CI on GitHub runs everything in about 7 minutes and is **required**: `main` refuses any change until it's green, even from you. A secret scanner before every commit, and gitleaks in CI. A commit message check | `.github/workflows/ci.yml`, `.husky/` |
| **S1.5** Empty shells | An app shell with a placeholder for every room, sign-in pages, an admin placeholder, a website placeholder, design tokens v0. Error monitoring (Sentry) and analytics (PostHog) wired in but off | `apps/app`, `apps/web`, `packages/ui` |
| **S1.6** Docs | The local setup guide, the architecture overview, the decision pages for the stack | `docs/runbooks/local-setup.md`, `docs/architecture/overview.md` |

**Checked live on 20 Nov** (`pnpm dev` was already running on this laptop):

```
pnpm health
  UP    Client app · Website · Supabase Auth · Supabase database API (the cloud project)
  UP    Job runner (Inngest dev)
  UP    Webhook route: billing · Webhook route: stripe-data (each has its signing secret)
  UP    Stripe data (practice sandbox): read-only test key set
  OFF   Email catcher (CI only) · Stripe one-click · Stripe billing · QuickBooks · AI model · Resend · Sentry · PostHog
Health: ok
app :3000 → 200 · website :3001 → 200 · jobs :8288 → 200
```

- "Off" means "no account or key yet". It isn't a failure: each one arrives in its sprint.
- CI is green on `main` (the last run was #388) and required on every pull request. Every CI run starts from a fresh copy of the repo and finishes in about 7 minutes, database and browser tests included. That covers the "fresh clone in under 15 minutes" demo.
- The cloud database has **1 login (yours)** and none of the CI test logins, as the setup guide promises.

### How it works (simple words, no jargon; the technical name in brackets)

- **One command starts three programs.** `pnpm dev` runs the client app (port 3000), the website (port 3001) and the job runner (port 8288). The database is not on your laptop: it is the cloud project `StratiqAI`. Emails are not sent: each one is printed in the app's log, so nothing reaches a real inbox by accident.
- **The `/health` page** is a dashboard of what's up. It only opens on your own machine.
- **One building, several rooms** (a monorepo). The app, the website and the shared parts sit in one repo. Some rooms have locked doors between them (import walls). The code that charges clients (billing Stripe) can never touch the code that reads a founder's Stripe (data Stripe). The maths engine can't touch the network or the database, so it can only calculate.
- **The database changes only through numbered change files** (migrations). Each one is tested on a throwaway database in CI first, then applied to the cloud. Every table has row-level security, meaning a founder can only ever read their own company's rows, and a robot check fails if a table doesn't have it.
- **The robot gatekeeper** (CI). Every proposed change runs about 7 minutes of checks on GitHub: formatting, code rules, types, tests, the secret scan, database tests, a full build and browser tests. `main` refuses the change until all of it is green.
- **Two doors for Stripe's messages** (webhooks): one for billing, one for founders' data, each with its own address and its own secret.

### Flaws and loose ends (each with a recommended fix)

**Out-of-date docs (they still describe the old local Docker database):**

| # | Flaw | Recommended fix |
|---|---|---|
| F1 | **The S1 sprint log** (`docs/sprints/S1.md`) says `pnpm dev` starts "local Supabase" and an "email catcher" (shown as UP). It also tells the next sprint the local database is shared by every worktree. All of that changed on 19 Nov | Add a "20 Nov" note, as on the S0 log, saying what is different today; keep the old text as history |
| F2 | **The architecture overview** (`docs/architecture/overview.md`) says the local environment is "Supabase in Docker" | Change that row: the code runs on the laptop; the database is the cloud project |
| F3 | **No decision page records the 19 Nov change.** ADR-0011 (your L10, "local first") still says local development uses Supabase in Docker. Your rule since 19 Nov is that local means local code, not a local database (recorded in `CLAUDE.md` and lesson E07, not word for word) | Add a dated note to ADR-0011 recording your 19 Nov rule (it refines L10, so no new decision page is needed) |

**Small, optional:**

| # | Flaw | Recommended fix |
|---|---|---|
| F4 | `/health` shows two email rows, "Email catcher: Off" and "Resend: Off". On your laptop the catcher never exists (it's CI only), so that row is noise | Show the catcher row only in CI. A two-line code change, checked with `pnpm health` |

**Not flaws, just so you know:**
- **Sentry and PostHog** are wired in but off. Their "a test error appears when switched on" check (S1.5.4) can't be proven until those accounts exist (S14/S15).
- **The app and website shells and design tokens v0** (S1.5) are the frontend you didn't like. Under ADR-0036 they stay until you decide their fate in S2, where Nova comes in.
- **Already fixed today:** the issue script that S1's tools include broke after the plan refresh and was repaired (lesson E20, PR #389).

### What Arnav needs to decide or provide

1. **"go"** for F1–F3 (documents only), with or without F4 (the small `/health` change), or **"Move to the next sprint"** to leave them noted here.
2. Nothing to provide: S1 needs no accounts or keys.

### Recommended next step

Say "go" for F1–F4. It's one small pull request: three document fixes and a two-line `/health` change, checked with `pnpm health`. Then "Move to the next sprint" takes us to **S2, the frontend, Nova-based**, the first sprint where you direct the look.

### Arnav's words (filled in during the talk)

**20 Nov 2026, answered as multiple choice:**
- After the S0 briefing, asked "What next for S0?": **"Move to S1"** (taken as "Move to the next sprint").
- After this briefing, asked "Fix S1's F1–F4, or move on to S2?": **"go"**
- After the fixes, asked "Close S1 and move to S2?", with "Move to the next sprint" and "Stay on S1" as the choices: **"just close s1"**. S1 closed in the walk on 20 Nov. S2 is next and hasn't started; Arnav starts it himself.

### Done after "go" (filled in while building)

**Branch `s1-walk-fixes`, PR [#390](https://github.com/ARNAV2684/StratiqAI/pull/390):**
- **F1:** the S1 sprint log (`docs/sprints/S1.md`) has a "20 Nov" note: what's different since 19 Nov, and the live check. The old "shared local stack" note is struck through and kept.
- **F2:** the architecture overview's "Local" row says the laptop runs the code and the database is the cloud project; Docker is CI only.
- **F3:** ADR-0011 (L10) has a dated note recording your 19 Nov rule, marked as not word for word, because your exact words weren't saved. Its old "Docker for local development" line is struck through, not deleted.
- **F4:** `/health` shows the "Email catcher" row only in CI (`apps/app/src/lib/health.ts`), with a new unit test for both cases (`health.test.ts`). Checked live: `pnpm health` no longer lists it and still says "ok".
- Also: `PROGRESS.md` shows S0 closed and S1 briefed and fixed; S0's 8 blocked cards are back in Backlog; S1's page, `09` and this briefing are current; the plan copy is refreshed.

### Left open

- Nothing in S1. **Closed 20 Nov** ("just close s1"). Next is S2, the first sprint where you direct the look, started by you in a fresh session.
- The repo's `PROGRESS.md` and the plan copy in `docs/plan/` don't show this close or the 20 Nov competitor-study mapping yet. The next repo session updates both (lesson E06: plan changes and code changes stay apart).
