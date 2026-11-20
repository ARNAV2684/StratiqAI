> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/01-foundations-before-frontend-reset.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Phase 1 · Foundations (S0, S1, S2)

Back to the [master plan](README.md).

---

## S0 · Home base

**Goal:** the private GitHub repo exists as the home for every document, every account is in hand (or requested from the owner), every open decision has an answer or a deadline, and the riskiest unknowns have been tested.

**Done when (demo):**
- The private repo `ARNAV2684/StratiqAI` is live with `docs/`, this plan, `CLAUDE.md`, labels, milestones S0–S16 and W1–W3, and issues for S0–S2.
- The access register shows every service as green, or requested with a named person.
- Every DEC in the README has an ADR: decided, or with a recommendation and a date.
- The four spike write-ups are in `docs/decisions/`.

**Sections:** Main session. **Depends on:** your "go".

### S0.1 · Repo and documentation home (step one)

| ID | Block | Done when |
|---|---|---|
| S0.1.1 | `DEC` Repo name: **`StratiqAI`** (you created it 18 Nov) | Name recorded in ADR-0001 |
| S0.1.2 | Create the **private** repo on `ARNAV2684` (**done 18 Nov by you**, still empty); the first push adds README, Node `.gitignore`, default branch `main` | Repo exists, visibility private |
| S0.1.3 | `DOC` Create the `docs/` skeleton (plan, decisions, architecture, data, design, engine, ai, runbooks, security, sprints, reference), each with an index README | Folders render on GitHub |
| S0.1.4 | `DOC` Move this master plan into `docs/plan/` and fix links | Plan renders with working links |
| S0.1.5 | `DOC` Write `CLAUDE.md`: the six sections, ground rules, "never touch the old vendor assets", "docs on every change", "no secrets", "only the main session merges" | File at repo root |
| S0.1.6 | Labels (§1–§6, FE, BE, DB, DOC, DEC, SPIKE, OWNER, TEST, SEC), milestones (S0–S16, W1–W3), Project board (Backlog → This sprint → In progress → In review → Done) | Visible in GitHub |
| S0.1.7 | One issue per S0, S1 and S2 block, linked to milestones; later sprints get issues when they start | Issues listed under milestones |
| S0.1.8 | Protect `main` (PR required, CI required once S1 adds it); PR template with "docs updated?" and "secrets checked?". Branch protection on a private repo needs a paid GitHub plan (Pro); on GitHub Free, CI checks and the PR habit stand in until you upgrade | A direct push to `main` is refused, or the plan gap is noted |

### S0.2 · Accounts and access

| ID | Block | Done when |
|---|---|---|
| S0.2.1 | GitHub: confirm the old `Stratiq-AI/stratiqai-app` stays read-only reference | Noted in the access register |
| S0.2.2 | Stripe **data**: the seeded sandbox ("StratiqAI test Account", 12 customers) plays the founder's account. A separate StratiqAI **platform** account in test mode turns on Connect, because the platform and the account that connects to it must be different accounts. Sign in to the Stripe connector via `/mcp` | The connector lists the sandbox's customers; the platform has a Connect client ID |
| S0.2.3 | Stripe **billing**: per DEC-09, create separate restricted keys (or a second account) for billing; keys go in a password manager, never in chat or the repo | Two separate key sets exist; access register updated |
| S0.2.4 | `OWNER` Intuit developer account (company email), an app with development keys, and a sandbox company | Sandbox company opens; keys stored safely |
| S0.2.5 | `OWNER` Start Intuit's production app review (long lead): list what it needs (privacy policy URL, terms, security answers) | Submitted, or a checklist of missing items with owners |
| S0.2.6 | Supabase: **done 18 Nov**. Project `StratiqAI` (ref `ozwccwjbsytxbxsdtzmx`, us-west-2, Postgres 17) in your org `ARNAV2684` becomes **staging**; local needs nothing; production gets its own project later, owned per DEC-19. Tables only ever arrive through migrations from the repo, never by hand in the dashboard | Project healthy; role recorded in the access register |
| S0.2.7 | Vercel: team for previews and staging | Team known |
| S0.2.8 | Anthropic API key (company account), Resend account, job runner account (DEC-06); Sentry and PostHog later | Each listed with status |
| S0.2.9 | `DOC` Access register `docs/runbooks/access.md`: every service, who owns it, who has access, where the secret lives (never the secret itself) | Complete and reviewed |

### S0.3 · Decisions

| ID | Block | Done when |
|---|---|---|
| S0.3.1 | `DOC` One ADR per locked decision L1–L14 | 14 ADRs, status Accepted |
| S0.3.2 | `DEC` Walk the open DEC-01…20 list: decide now or set the "decide by" sprint | Every DEC has a status |
| S0.3.3 | `OWNER` Ask the owner questions (Friday call); record answers as ADRs | Answers in `docs/decisions/` |

### S0.4 · Reference library

| ID | Block | Done when |
|---|---|---|
| S0.4.1 | `DOC` Owner's questionnaire answers (12 Nov) as text: `docs/reference/owner-answers-2026-11-12.md` | File in repo |
| S0.4.2 | `DOC` Metric Source Map exported per sheet (V1 Metrics, Live Inputs, Forecast and Later, Decisions, Worked Checks, Read Me) | `docs/reference/metric-source-map/` |
| S0.4.3 | `DOC` Short summaries of the five track notes (engine, sample data, brand, architecture, overall) | `docs/reference/tracks/` |
| S0.4.4 | `DOC` Website audit of stratiqai.ai (see W1 for findings) | `docs/reference/website-audit-2026-11-18.md` |
| S0.4.5 | `DOC` Lucid Field Map: page list, link, and what is out of date (Auth0, pasted Stripe key, Nova screens; no onboarding, billing or admin) | `docs/reference/lucid-field-map.md` |
| S0.4.6 | `DOC` V1 Deliverables sheet and V1 Build Plan v2 link | `docs/reference/v1-deliverables.md` |

### S0.5 · Spikes (prove the risky parts before building)

| ID | Block | Done when |
|---|---|---|
| S0.5.1 | `SPIKE` Stripe one-click: try Connect OAuth with read-only access and a Stripe App install on the sandbox; which lets us read an existing account's subscriptions, invoices and payouts? | ADR for DEC-08 with evidence; fallback (guided restricted-key paste) written down |
| S0.5.2 | `SPIKE` QuickBooks OAuth with a `localhost` redirect; pull CompanyInfo, Accounts and one General Ledger report from the sandbox | Tokens obtained, responses saved as fixtures, throttling limits noted |
| S0.5.3 | `SPIKE` Can a Stripe sandbox hold 24 months of back-dated history (backdated subscriptions, test clocks)? | Method chosen, or "fixtures for history + live sandbox for recent months" agreed |
| S0.5.4 | `SPIKE` Does the QuickBooks ledger report reproduce the owner's export (running balances, full history, totals)? This is his Q5 condition | Diff report written; pass or go back to the owner |
| S0.5.5 | `SPIKE` The Stripe sandbox already holds practice data (12 customers created 16 Nov, MRR $17,200, ARR $206,400, balance $32,840.40, seen 18 Nov). Find out who seeded it and whether it's the practice company; keep it or reset it | Decision recorded; seed script or notes saved |

### S0.6 · How we work

| ID | Block | Done when |
|---|---|---|
| S0.6.1 | `DOC` `docs/plan/how-we-work.md`: main session + section sessions, branch names, one PR per chunk, review in the main session | File in repo |
| S0.6.2 | `DOC` `docs/plan/definition-of-done.md` for blocks, chunks and sprints | File in repo |
| S0.6.3 | `DOC` Sprint log template `docs/sprints/_template.md` (goal, shipped, demo, decisions, plan changes) | Template exists |

**Docs produced:** ADR-0001 onwards, access register, reference library, spike reports, ways of working.

---

## S1 · Skeleton that runs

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

## S2 · Feels like home, designed

**Goal:** a clickable prototype of onboarding and the dashboard, on mock numbers, that a founder recognises at first sight, plus the design system to build it.

**Done when (demo):**
1. The prototype covers every V1 screen.
2. 2–3 founders (the owner plus a design partner) each find cash, runway and MRR in under 10 seconds without help.
3. The design system lives in `packages/ui` with a gallery page.
4. V1 screen specs are frozen in `docs/design/screens/`.

**Sections:** §2 leads; §6 (chat screens), §3 (admin screens); the main session reviews. **Depends on:** S1, and your vision session (S2.1.1).

### S2.1 · Your vision first

| ID | Block | Done when |
|---|---|---|
| S2.1.1 | `DOC` Session where you walk through your frontend vision; captured with sketches | `docs/design/vision.md` |
| S2.1.2 | `DOC` Design principles: feels like home, plain English, forward-looking first, a daily reason to visit, calm and fast | `docs/design/principles.md` |
| S2.1.3 | `DEC` AI CFO name and persona (DEC-15) | ADR merged |

### S2.2 · Familiarity study

What the Stripe sandbox showed on 18 Nov:
- **Layout:** left sidebar (Home, Balances, Transactions, Customers, Product catalogue; pinned Shortcuts; Products), top search, "+" create button, and help, notifications and settings top-right.
- **Home:** a "Today" strip, then "Your overview" metric cards with one date range, a "Compare: previous period" switch and "More details".
- **Billing overview:** tabs for Revenue, Usage, Subscribers, Trials, Churn and Collections, headlined by MRR, MRR growth and ARR.
- **Lists:** search, filter and export, then a detail page.
- **Sandbox:** a banner across the top.

| ID | Block | Done when |
|---|---|---|
| S2.2.1 | Stripe walkthrough: pattern inventory with screenshots (home cards, date range + compare, billing tabs, lists, detail pages, sandbox banner, shortcuts, search, "+" button) | `docs/design/familiarity/stripe.md` |
| S2.2.2 | QuickBooks sandbox walkthrough: "+ New", dashboard widgets (profit and loss, expenses by category, bank accounts, invoices), the Reports centre, drill-down to transactions, the privacy toggle | `docs/design/familiarity/quickbooks.md` |
| S2.2.3 | Founder vocabulary: words they read daily in both tools, mapped to our metric names, each with a plain-English line | `docs/design/vocabulary.md` |
| S2.2.4 | Keep vs renovate table, and a "never copy" list (their colours, logos, exact screens) | `docs/design/keep-vs-renovate.md` |

### S2.3 · Information architecture

| ID | Block | Done when |
|---|---|---|
| S2.3.1 | Sidebar rooms. Proposal: **Home, Cash & runway, Revenue, Spending, Scenarios, Ask**; at the bottom **Action required, Connections, Settings** | Agreed in an ADR |
| S2.3.2 | Top bar: search (⌘K), date range + compare, privacy toggle (hide numbers), help, notifications, profile | Spec written |
| S2.3.3 | Page inventory, URL map, navigation diagram, mobile navigation | `docs/design/ia.md` |
| S2.3.4 | Onboarding flow: set password → welcome → company details → plan & card (optional) → connect QuickBooks → connect Stripe → reading your books → first look; with skip and resume rules | Flow diagram in docs |
| S2.3.5 | Admin console map: leads, clients, invites, onboarding status, sync health (no client numbers by default) | Map in docs |

### S2.4 · Design system v1 (`packages/ui`)

| ID | Block | Done when |
|---|---|---|
| S2.4.1 | `FE` Tokens: colour, type scale, spacing, radius, elevation, motion | Tokens published |
| S2.4.2 | `FE` Layout: app shell (sidebar, top bar), page header, grid, mobile shell | In the gallery |
| S2.4.3 | `FE` Data components: metric card (value, comparison, sparkline, "more details"), charts (line, area, forecast band, bars), tables (search, filter chips, export, pagination), status pills, drill-down drawer | In the gallery |
| S2.4.4 | `FE` Inputs: forms, stepper, date range picker with presets + compare, toggles, connect buttons (the QuickBooks button follows Intuit's brand rules) | In the gallery |
| S2.4.5 | `FE` States: empty, loading skeleton, error, toast, banner (practice company / sandbox), privacy blur | In the gallery |
| S2.4.6 | `FE` "Explain" pattern: term + plain-English line + "show the maths" + "ask about this" | In the gallery |
| S2.4.7 | `FE` `TEST` Accessibility pass (contrast, keyboard, focus, labels); gallery at `/design` | Automated a11y check passes |

### S2.5 · Screens (high fidelity, on mock data)

| ID | Block | Done when |
|---|---|---|
| S2.5.1 | `FE` Onboarding: all 8 steps, including skipped and error states | Specs in `docs/design/screens/onboarding.md` |
| S2.5.2 | `FE` Home: "since yesterday" brief, metric cards (cash, runway, net cash burn, MRR), cash projection, action preview | Spec frozen |
| S2.5.3 | `FE` Cash & runway, Revenue, Spending, plus the drill-down drawer and table | Specs frozen |
| S2.5.4 | `FE` Scenarios (Base, Best, Worst, Custom) and Decisions history | Spec frozen |
| S2.5.5 | `FE` Ask (AI CFO): full page and side panel, source chips, "data as of", memory panel | Spec frozen |
| S2.5.6 | `FE` Action required, Connections, Settings (company, team, billing, notifications) | Specs frozen |
| S2.5.7 | `FE` Admin console: leads list, lead detail, client detail, invite | Spec frozen |

### S2.6 · Prototype and first-look test

| ID | Block | Done when |
|---|---|---|
| S2.6.1 | `FE` Clickable prototype in `apps/app` behind a prototype flag, on mock practice-company numbers | Runs locally end to end |
| S2.6.2 | `TEST` First-look test script: find cash, runway, MRR and the biggest cost; ask one question. Run with 2–3 founders | Findings in `docs/design/first-look-test.md` |
| S2.6.3 | Fix what the test found; freeze the V1 screen specs | Specs marked frozen |
