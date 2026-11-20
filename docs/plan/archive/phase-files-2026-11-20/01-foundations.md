> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/phase-files-2026-11-20/01-foundations.md`. Change the source first, then run `pnpm docs:mirror-plan`.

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

## S2 · The frontend, Nova-based, directed by Arnav

> **Rewritten 20 Nov 2026 (the frontend reset).** S2 was "Feels like home, designed": a new design system, screen specs and a clickable prototype. Arnav didn't like the frontend built that way during the overnight run and stabilization. He decided that his own Nova frontend becomes the base of the app (L15), that he directs every frontend piece himself (L16), and that the AI CFO is called Nova (L17). The old S2 work is listed in S2.0 and kept, not deleted.

**Goal:** the app's frontend is Nova, ported into the real app and shaped the way Arnav directs. Every frontend piece that exists today (the website, onboarding, the admin console, the app's look) has been opened by Arnav and decided: keep, change, replace with Nova, or retire.

**Done when (demo):**
1. Nova's screens run inside `apps/app` (Next.js), signed in, on mock practice-company numbers that have the same shape as a saved engine run.
2. Every row in the S2.1 list has Arnav's decision written down, and the changes he asked for are built.
3. The look (tokens, type, motion, the Nova mascot) lives in `packages/ui`, and the `/design` gallery shows it.
4. The website matches the new look and Arnav's direction.
5. Arnav says the frontend is his. Then the first-look test (cash, runway and MRR in under 10 seconds) runs with 2–3 founders.

**Sections:** §2 leads; §1 (website), §6 (Nova's chat and companion), §3 (admin screens). **Depends on:** S1. **Pace:** Arnav's; one piece at a time, each started on his word.

**How S2 runs:**
- In a new session, started by Arnav.
- One piece at a time. Arnav opens the piece, says what he wants, and the session builds exactly that, then shows it to him.
- **Nothing is deleted** without Arnav saying so, piece by piece. Work that is replaced moves to an `archive/*` branch or folder; it is never thrown away.

### S2.0 · What exists today (kept until Arnav decides)

| Piece | Where | Built in |
|---|---|---|
| **The Nova frontend** (the base) | `..\stratiqai-frontend\` (Vite + React 19, Tailwind, Three.js, Framer Motion, Recharts, Zustand). Pages: Wake, Boot, Command Center, Decision Lab, Health Check, Cash Forecast, Alerts, Memory, Connections, Board Report. Nova: 3D core, mascot (Holo Tally in Gold), companion, console, voice. Design system "Console" (Paper and Graphite modes; amber = a person, cool blue = an instrument) | Arnav, 31 Oct to 2 Nov, for the YC demo |
| The YC demo video | `..\yc-video\` (`out/stratiqai-yc-demo.mp4`) | Arnav, Nov |
| The website | `apps/web` (warm paper, ink, petrol accent) | W1, W2 (overnight run; baseline in ST6) |
| The app's look and component set | `packages/ui` (`tokens.css`, components); gallery at `localhost:3000/design` | S2.4 (overnight run) |
| Principles, sidebar rooms, vocabulary, 12 screen specs (drafts) | `docs/design/` | S2.1–S2.5 (overnight run; drafts since ST2) |
| The clickable prototype | branch `parked/s2-6-prototype` | S2.6 (overnight run) |
| The admin console screens | `apps/app` → `/admin` | S3.4 |
| Sign-in and set-password screens | `apps/app` | S3.2 |
| The familiarity study (Stripe walkthrough; QuickBooks waits for the Intuit sandbox) | `docs/design/familiarity/` | S2.2 |
| cfo.ai ideas | `docs/website/reference-cfo-ai.md` | ST6 |

### S2.1 · Arnav opens each piece and directs it

One block per piece. Each block: Arnav looks at it (running locally), says what he wants, the decision is written in `docs/design/direction.md`, and the build follows in S2.2 to S2.5. The order is Arnav's; this is a suggestion.

| ID | Block | Done when |
|---|---|---|
| S2.1.1 | `DEC` Nova as a whole: what stays exactly as in the YC demo, what changes. Includes L9 "feels like home" (Stripe and QuickBooks structure): keep it, blend it with Nova's Command Center, or drop it | Written in `direction.md` |
| S2.1.2 | `DEC` Nova's look: Console tokens, type, Paper and Graphite modes, motion; the mascot (Holo Tally in Gold or another from `docs/mascot-options/`) | Written |
| S2.1.3 | `DEC` Nova's screens, one by one: Command Center, Cash Forecast, Health Check, Decision Lab, Alerts, Memory, Connections, Board Report, Wake and Boot. For each: keep, change, or later (Board Report and the Wake/Boot intro aren't in the V1 list yet) | One decision per screen |
| S2.1.4 | `DEC` Nova's companion: roaming, briefing, the command bar (⌘K), "Show the math", "Send to my accountant", and whether Nova speaks in V1 (DEC-15) | Written |
| S2.1.5 | `DEC` The sidebar and page list: Nova's pages vs the drafted rooms (Home, Cash & runway, Revenue, Spending, Scenarios, Ask; Action required, Connections, Settings) | Written in `docs/design/ia.md` |
| S2.1.6 | `DEC` Onboarding (the 8 steps: set password → welcome → company details → plan & card → QuickBooks → Stripe → reading your books → first look) in Nova's look | Written |
| S2.1.7 | `DEC` The admin console (your team's side) in Nova's look, or kept plain | Written |
| S2.1.8 | `DEC` The website: each page (Home, How it works, Product, Security, Pricing, About, Blog, Get early access), its message and its look; the cfo.ai ideas | One decision per page |
| S2.1.9 | `DEC` What happens to the pieces Arnav doesn't keep: the old tokens and components, the draft specs, the prototype branch (archived, never deleted without his word) | Written |

### S2.2 · Bring Nova into the real app

| ID | Block | Done when |
|---|---|---|
| S2.2.1 | Copy the Nova source into the repo as a read-only snapshot (for example `reference/nova/`), so every session can read it; the original folder stays untouched | Snapshot merged |
| S2.2.2 | `FE` Port Nova's look into `packages/ui`: tokens (Paper and Graphite), fonts, motion, the base components (`ui.tsx`), charts (runway chart, waterfall, sparkline, mini projection, source trace) | In the `/design` gallery |
| S2.2.3 | `FE` Port the Nova mascot and core (Three.js) as `packages/ui` components, loaded only where used so pages stay fast | In the gallery; page speed checked |
| S2.2.4 | `FE` Port the app shell (`AppShell`), the top bar, Brief me, mute and the mode switch into `apps/app` | Shell runs signed in |
| S2.2.5 | `FE` Port each screen Arnav kept in S2.1.3 into the Next.js routes, with the changes he asked for | Each screen runs locally |
| S2.2.6 | `BE` A mock "saved run" for the practice company in the engine's output shape. Screens read only from it, never from Nova's in-browser engine (`src/engine`) or sample numbers (`src/data`), which are not ported (rule 7). S9 swaps the mock for real saved runs | No sums in screen code; a lint or test proves it |
| S2.2.7 | `FE` Nova's companion and console as UI only, with canned answers marked "demo"; the grounded answers arrive in S11 and memory in S12 | Works on the mock run |

### S2.3 · Onboarding and admin in the new look

| ID | Block | Done when |
|---|---|---|
| S2.3.1 | `FE` Onboarding screens designed in the new look from S2.1.6 (S4 builds their logic) | Specs in `docs/design/screens/onboarding.md` |
| S2.3.2 | `FE` Sign-in, set password and the admin console restyled as S2.1.7 says | Built; the existing tests still pass |

### S2.4 · The website, redone

| ID | Block | Done when |
|---|---|---|
| S2.4.1 | `FE` `apps/web` restyled in the new look, page by page, as S2.1.8 says (the W lane's W1 and W2 are reopened for this) | Each page approved by Arnav |
| S2.4.2 | `TEST` The early-access form still sends leads to the admin console, end to end | Playwright green in CI |

### S2.5 · Checks and the first-look test

| ID | Block | Done when |
|---|---|---|
| S2.5.1 | `TEST` Accessibility (contrast in both modes, keyboard, focus, labels) and reduced motion (the mascot and core calm down) | Automated check passes |
| S2.5.2 | `TEST` Page speed with Three.js on the page (budget written first) | Budget met |
| S2.5.3 | `TEST` First-look test: find cash, runway, MRR and the biggest cost; ask Nova one question. Run with 2–3 founders | Findings in `docs/design/first-look-test.md` |
| S2.5.4 | `DOC` Screen specs updated to what was built and marked frozen; `docs/design/README.md` says which old drafts were replaced | Specs frozen |
