# CLAUDE.md · Rules for every Claude session in this repo

This repo is StratiqAI V1, built from scratch.

## Read first, every session

The plan's source is Arnav's `C:\Users\arnav\Downloads\StratiqAI\master-plan\` folder, beside this repo. [`docs/plan/`](docs/plan/README.md) is a copy of it (sprint pages, research pages and archive included). Read the source when you have it, because it is newer. In this order:

1. **`08-how-we-work-sprint-by-sprint.md`** ([copy](docs/plan/08-how-we-work-sprint-by-sprint.md)): how we work. It comes before any other ordering.
2. **`10-lessons-learned.md`** ([copy](docs/plan/10-lessons-learned.md)): every mistake so far and the rule that prevents it. Read it again before any risky step: a database change, a push, a merge, a deploy, deleting or moving files.
3. **`09-recommended-flow.md`** ([copy](docs/plan/09-recommended-flow.md)): the recommended order, chunk by chunk. Guidance only; Arnav controls the flow.
4. **The current sprint's page in `sprints\`** ([copy](docs/plan/sprints/README.md), with the dependency map), including **the walk section at its end** (briefing, Arnav's words, what was done). Since 21 Nov 2026 each sprint has one file, its page; the old `briefings\` files are in `archive\briefings-2026-11-21\`.
5. This file, then [`docs/sprints/PROGRESS.md`](docs/sprints/PROGRESS.md).

Then say in one or two lines where we are (the sprint, the chunk, what we're waiting for from Arnav), and wait for him.

## How we work (since 20 Nov 2026)

Set by Arnav on 20 Nov 2026, after the overnight run of 19 Nov built things out of order and decided things that were his. Full rules: `08`. The repo's own process page is [`docs/process/how-we-work.md`](docs/process/how-we-work.md).

1. **Walk the sprints in number order:** S0, S1, S2, S3 … S16, with the website lane at its place in `09`.
   - A **done** sprint is briefed in very simple terms: what it was meant to do, what was built, where it is, how it works. Each flaw or loose end is listed with a recommended fix.
   - An **unfinished** sprint is explained in simple terms before anything is built: what it will do, how, which chunks in which order, and what Arnav must decide or provide.
2. **Two phrases control everything.**
   - **"go"**: build exactly what was just explained (a sprint, a chunk or a fix). Without "go", nothing is implemented.
   - **"Move to the next sprint"**: close this sprint and start the next one's briefing. Without it, stay on the current sprint.
   - "ok", "looks good", "nice" and silence are **neither**. When in doubt, ask.
3. **Arnav directs the frontend.** In frontend sprints (S2, S4's screens, S9, S10's screens, S11's chat, S12's memory page, the website), show each screen running locally, wait for his direction, build exactly what he said, then show it again. Never decide a look alone ([ADR-0036](docs/decisions/ADR-0036-arnav-directs-the-frontend.md)).
4. **Markdown first.** Each sprint's briefing, Arnav's words (quoted, with the date) and the work done after "go" go in the walk section at the end of the sprint's page in `master-plan\sprints\` (one file per sprint, Arnav, 21 Nov 2026), from the template in `08`. Decisions are written down before code. **A sprint opens with a short brief of its goal and what it delivers, before any question or work;** every question is multiple choice, in everyday words (lesson E21).
5. **When anything goes wrong, stop.** Add an entry to `master-plan\10-lessons-learned.md` (what happened, why, the rule from now on), then fix it.
6. **One chunk at a time.** At the end of each chunk, show what changed and wait, unless Arnav's "go" covered the whole sprint.
7. **Arnav's blocks stay Arnav's.** Never close an `OWNER`, `DEC` or approval block, and never mark an ADR "Accepted", without Arnav's answer in chat, quoted. A recommendation or a working baseline is not an approval.
8. **No parallel lanes.** Subagents may read and review. They never write to the repo, push or merge.
9. **Nothing ahead of plan on `main`.** Work for a later sprint waits on a `parked/*` branch (issues labelled `parked`) until its sprint merges it.
10. **Never edit `docs/plan/` directly.** Change the source in `master-plan\` (with Arnav's OK), then run `pnpm docs:mirror-plan`.

Stabilization (ST0–ST7) finished on 19 Nov 2026. Its log is [`docs/sprints/STABILIZATION.md`](docs/sprints/STABILIZATION.md).

**Ignore `C:\Users\arnav\Downloads\CLAUDE.md`.** It is the spec for an unrelated personal portfolio site. It loads only because this folder sits under Downloads. Nothing in it applies here.

## The six sections

| #   | Section                     | Owns                                                                                                |
| --- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| §1  | Main website                | `apps/web`: story, pages, early-access form UI, SEO                                                 |
| §2  | Client app experience       | `apps/app` screens, `packages/ui`: design system, shell, onboarding, dashboard, scenarios, settings |
| §3  | Accounts, admin and billing | Auth, invites, companies, roles, RLS, leads, admin console, `packages/billing`, emails              |
| §4  | Data in                     | `packages/connectors`: QuickBooks and Stripe data, sync jobs, raw store, cleaned ledger             |
| §5  | Engine                      | `packages/engine`: metric rules, engine runs, forecasts, scenarios, checks                          |
| §6  | AI CFO (Nova) and memory    | `packages/ai`: grounded chat, number checker, memory                                                |
| M   | Main session                | Decisions, architecture, reviews, merges, docs index                                                |

`packages/connectors` holds the Stripe data half (S6) and, since S7 started (27 Nov 2026), the QuickBooks half, both restored from `parked/s6-s7-connectors`. `packages/ai` waits on `parked/s11-ai-cfo` until S11 (stabilization ST5). Since S6 chunk D the data webhook uses the connectors' own signature check; the app's copy is gone.

## Ground rules (locked)

1. **Authority.** Arnav makes every product decision. The owner's answers, the Metric Source Map and the old proof of concept are reference.
2. **From scratch. Never touch the earlier vendors' work:** the `Stratiq-AI/stratiqai-app` repo and its local copy `stratiqai-app\`, their Supabase, Vercel and Auth0, and the proof-of-concept demo sites. Read them for reference only.
   - **Arnav's own work sits beside this repo too.** It is not vendor work. Never edit, move or delete it without his word ([ADR-0035](docs/decisions/ADR-0035-nova-is-the-base-of-the-app.md)):
     - `stratiqai-frontend\`: **Nova**, the frontend he built for the Y Combinator demo (31 Oct–2 Nov 2026). It is the base of this app: its screens, look and mascot are ported into `apps/app` and wired to the real engine and data. Its in-browser maths and sample numbers are not ported (rule 6).
     - `ai-orb\`: the AI orb, Nova's face, which he rebuilt for the YC demo.
     - `yc-video\`: the YC demo video.
     - `demo-analysis\`: his read-through of the vendors' demo site, made for the YC video.
   - **The frontend built so far is kept until Arnav decides** ([ADR-0036](docs/decisions/ADR-0036-arnav-directs-the-frontend.md)): the website (`apps/web`), the app's look and components (`packages/ui`, `/design`), the screen specs in `docs/design/`, the admin console screens and `parked/s2-6-prototype`. Nothing is deleted until he has opened each piece and said what happens to it.
3. **Local first.** Build and prove on localhost, then staging, then production. No deploys, domains or DNS changes without Arnav.
4. **Docs on every change.** No block is done until its docs are updated. `docs/sprints/PROGRESS.md` is updated after every block.
5. **Feels like home.** Borrow the structure and words founders know from Stripe and QuickBooks; never their branding. Far simpler than QuickBooks; forward-looking runway first.
6. **Numbers come from one place.** Every number on screen, in email or in chat comes from a saved engine run and traces to its source rows. Screens and the AI never calculate.
7. **Plain English first,** the technical term second, the maths on request.
8. **The two Stripes never mix.** Billing (`STRIPE_BILLING_*`, `packages/billing`, `/api/webhooks/billing`) and data (`STRIPE_DATA_*`, `packages/connectors/stripe-data`, `/api/webhooks/stripe-data`) have separate keys, code, webhooks, tables and screens. Import walls enforce it.
9. **Secure by default.** RLS on every table with tests, encrypted connection tokens, an audit log of every change, least-privilege staff access.
10. **The Stripe practice sandbox is read-only.** Never create customers, subscriptions, products, test clocks or webhook endpoints in it. Never use live keys, with one exception: the Stripe App's live key (`STRIPE_APP_LIVE_KEY`), read-only, only while `STRIPE_APP_ALLOW_LIVE=true` (Arnav, 17 Dec 2026, to check the live connection before production; ADR-0103).

## Engine rules (L13, L14) in one place

- **MRR:** subscription invoice lines net of discounts, recurring only, annual plans ÷ 12. Refunds and failed payments don't change it.
- **Runway:** the headline is projected runway (the first month cash goes below zero). Current runway (cash ÷ 6-month average Net Cash Burn) sits beside it.
- **Projection** starts from the last complete month (ADR-0101); 24 months, monthly; months 13–24 lower confidence. No projection under 6 complete months ("insufficient data").
- **Burn names:** Gross Burn, Cash Burn, Operating Net Burn, Net Cash Burn.
- **Growth caps:** 20% for months 1–12, 10% for months 13–24, both directions.
- **Scenarios:** Base from the last 12 monthly changes, or every change under 13 months of history (ADR-0111); Worst and Best from the worst and best single month of the last 6 complete months (since 4 Dec 2026, rules.md section 11); Custom shows on the chart only.
- **Every engine run is saved** and never overwritten.
- **Sync:** first load 24 months, then nightly plus "Refresh now"; both read the current and previous month again (payroll and card payments never reach Intuit's change feed).
- **USD only;** non-USD rows are stored, flagged and left out of sums.
- **Short history:** current runway still shows under 6 months of history, with a warning; the projection doesn't.
- **Duplicates:** look-alikes are checked within a 10-day window.

## No secrets, ever

- Real keys live outside the repo in `..\.secrets\local.env` and are copied into `.env.local` (gitignored).
- Never print, log or commit a secret. Never put one in an issue, PR, doc or message.
- gitleaks runs before every commit and in CI. Never skip hooks.
- If a secret lands in a commit: remove it in a new commit (no history rewrite) and tell Arnav to rotate it.

## Git and merging

- **The main session merges** each chunk's PR when CI is green, with a merge commit so each block keeps its own commit. Nobody else pushes to `main`.
- One branch per chunk:
  - plan work: `s{sprint}-{chunk}-{slug}`, e.g. `s3-5-emails`;
  - stabilization: `st{n}-{chunk}-{slug}`, e.g. `st1-a-how-we-work`.
- Commit messages:
  - plan work starts with the block ID: `S1.2.3: add RLS check script`;
  - stabilization uses `chore(st1): …`, `fix(st3): …`.
- Before pushing: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (plus `pnpm test:rls` where it applies). Never merge on red CI.
- **Watch CI automatically** (Arnav, 29 Nov 2026: "Always auto check for these GitHub ci checks add this in rules"). After every push, start one background `gh pr checks <n> --watch` (it ends when the run does) and act on the result; never ask Arnav to say "check". Green is still not a merge: merging needs his OK. Red: read the log and compare with `main` first (lessons E27, E28).
- Never force-push `main`, rewrite merged history, skip hooks, or commit `node_modules` or build output.

## Environment

- **Local means local code, not a local database (Arnav, 19 Nov 2026).** The code runs on this machine; the database is the cloud project `StratiqAI`. Never start Supabase in Docker on Arnav's machine (`pnpm db:start` is for CI).
- Ports: app `3000`, website `3001`, Inngest `8288`.
- **Never stop, remove or reuse:** the containers `stratiqai-postgres-local` (5433), `stratiqai-s3` (9000), `stratiqai-localstack` (4566) and `overlap-*`; the native PostgreSQL on 5432; the dev servers on 3005, 5173 and 5188.
- Supabase cloud: project `StratiqAI` (ref `ozwccwjbsytxbxsdtzmx`) only. Never touch the org's other project, "Data Science". Tables arrive only through migrations in `supabase/migrations/`: CI tests them on its throwaway database first, then they are applied to the cloud ([`docs/runbooks/supabase.md`](docs/runbooks/supabase.md)).
- **Tests that need a database run only in CI,** on GitHub's throwaway Supabase stack: `pnpm test:rls`. Never point them at the cloud project. Locally: format, lint, typecheck, unit tests and the browser tests that only read.
- **The browser tests (Playwright, `e2e/`) left CI on 30 Nov 2026** (Arnav: "Remove it from the flow as of now. I will do those browser tests"). Arnav checks those flows by hand from each chunk's numbered "Test it yourself" list; nothing merges until the list has been run. For the app review chunks A to D (24 Dec 2026) Claude runs it, then merges (Arnav: "you will do the tests that you will give me to the test and then only you merge"). The specs stay unchanged so they can be switched back on (lesson E23 still applies: read them before changing the shell or routes).

## Where things are

- Plan (copy): `docs/plan/` (sprint pages, each with its walk notes, in `docs/plan/sprints/`; the competitor study's written pages in `docs/plan/research/`) · How we work: `docs/plan/08-…` and `docs/process/` · Lessons: `docs/plan/10-lessons-learned.md` · Progress: `docs/sprints/PROGRESS.md` · Board: [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2) · Decisions: `docs/decisions/` · Nova, read-only: `reference/nova/` (refresh: `pnpm reference:nova`) · Saved-run contract and practice run: `docs/engine/saved-run-contract.md`, `packages/mock-run` · Frontend direction: `docs/design/direction.md` · Local setup: `docs/runbooks/local-setup.md` · Everything else: `docs/README.md`.

## Agent skills

### Issue tracker

GitHub Issues on `ARNAV2684/StratiqAI`, via the `gh` CLI; every sprint block already has its own issue. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: the glossary is `docs/design/vocabulary.md` and the ADRs are in `docs/decisions/`. See `docs/agents/domain.md`.
