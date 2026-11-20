> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/README.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# StratiqAI V1 · Master Plan

**Version 1.0 · 18 Nov 2026 · Product build lead: Arnav**
**Status: draft for your approval. Nothing is built until you say "go".**
**Updated 20 Nov 2026: the frontend reset (below).**

> **Frontend reset (Arnav, 20 Nov 2026)**
>
> 1. **Nova is the base of the app.** The Nova frontend in `..\stratiqai-frontend\` is Arnav's own work: the dashboard he built for the Y Combinator demo (31 Oct to 2 Nov), recorded in `..\yc-video\`. It is not the earlier vendors' work. Its screens, look and mascot are ported into the real app (`apps/app`, Next.js) and wired to the real engine and data. This replaces L12 (see L15).
> 2. **The frontend built so far is redone, under Arnav's direction.** Arnav didn't like the frontend built during the overnight run and stabilization: the website (`apps/web`), the app's look and component set (`packages/ui`, `/design`), the draft screen specs and the parked prototype. **Nothing is deleted.** All of it stays where it is until Arnav has opened each piece and said what happens to it. He directs every piece himself and gives it his own touch (L16).
> 3. **The AI CFO is called Nova** (L17; closes the name half of DEC-15).
> 4. **S2 is rewritten** as "the frontend, Nova-based and directed by Arnav" ([`sprints/S02-the-frontend-nova-based-directed-by-arnav.md`](sprints/S02-the-frontend-nova-based-directed-by-arnav.md)). It comes in its normal place in the walk below, after S0 and S1.
>
> **The sprint-by-sprint walk (Arnav, 20 Nov 2026).** In a new session, we walk the plan in number order, S0 → S1 → S2 → S3 …:
> - A finished sprint is **briefed** so Arnav has its full context. Its flaws are listed with fixes.
> - An unfinished sprint is **explained** in simple terms before anything is built.
> - Nothing is built until Arnav says **"go"**. Nothing moves on until he says **"Move to the next sprint"**.
> - In frontend sprints, Arnav redirects the look.
> - The work is **markdown first**, and every mistake goes into a lessons file that every session reads.
>
> See [`08-how-we-work-sprint-by-sprint.md`](08-how-we-work-sprint-by-sprint.md), [`09-recommended-flow.md`](09-recommended-flow.md) and [`10-lessons-learned.md`](10-lessons-learned.md). These rules come before any other ordering in this plan. Every sprint has its own page with its dependencies in [`sprints/`](sprints/README.md). The repo's copy (`docs/plan/`) includes the `sprints/` and `archive/` folders (since 20 Nov, PR #387) and, since 21 Nov, the written pages of `research/` (the screenshots stay on Arnav's laptop). Since 21 Nov each sprint has one file, its page in `sprints/`.
> 5. **Nova's own maths doesn't come across.** Nova computes its numbers in the browser from a sample company (`src/engine`, `src/data`). In the real app every number still comes from a saved engine run (rule 7), so the ported screens read saved runs, and use mock practice-company numbers until S8 and S9.

This folder is the plan for building StratiqAI V1 from scratch: the main website, the client app (onboarding + dashboard + AI CFO) and the whole backend. It moves into the new GitHub repo as `docs/plan/` in the first sprint (block S0.1.4).

| File | What it covers |
|---|---|
| `README.md` (this file) | Rules, sections, stack, sprint map, timeline, decisions, owner questions, ways of working, risks |
| **[`sprints/`](sprints/README.md)** | **One page per sprint (since 20 Nov): in simple words, where it stands, its dependencies (needs first, needed by, needs from outside), then its full plan. The source for every sprint, with a dependency map** |
| [`01-foundations.md`](01-foundations.md) | Index page: S0 Home base · S1 Skeleton that runs · S2 The frontend, Nova-based, directed by Arnav |
| [`02-accounts-and-onboarding.md`](02-accounts-and-onboarding.md) | Index page: S3 Accounts, invites and admin console · S4 Onboarding and billing |
| [`03-data-in.md`](03-data-in.md) | Index page: S5 One shape for data · S6 Live Stripe · S7 Live QuickBooks |
| [`04-engine-and-dashboard.md`](04-engine-and-dashboard.md) | Index page: S8 Engine v1 · S9 Dashboard on real numbers · S10 Scenarios and financial memory |
| [`05-ai-cfo.md`](05-ai-cfo.md) | Index page: S11 Grounded AI CFO chat · S12 Memory that compounds (the hero) |
| [`06-watch-hardening-launch.md`](06-watch-hardening-launch.md) | Index page: S13 Watch · S14 Hardening and trust · S15 Staging and the owner's test · S16 First real founder |
| [`07-website-lane.md`](07-website-lane.md) | Index page and the website audit: W1 Story and structure · W2 Build the new site · W3 Launch the site |
| [`08-how-we-work-sprint-by-sprint.md`](08-how-we-work-sprint-by-sprint.md) | **Read first.** The walk (S0 → S1 → …), the two control phrases ("go", "Move to the next sprint"), markdown first, the briefing template |
| [`09-recommended-flow.md`](09-recommended-flow.md) | The recommended order, chunk by chunk (S3.1, S3.2 …), with each chunk's real state. Guidance only; Arnav controls the flow |
| [`10-lessons-learned.md`](10-lessons-learned.md) | Every mistake so far and the rule that prevents it. Read at the start of every session |
| [`sprints/`](sprints/README.md) | One page per sprint, and since 21 Nov the only file per sprint: the plan, then at the end the walk (briefing, flaws, Arnav's words, what was built). The old `briefings/` files are in `archive/briefings-2026-11-21/` |

---

## 1. How to read this plan

- **Sprint → Chunk → Block.** Every sprint has one goal. It is split into chunks (a theme of work), and each chunk into blocks (one small, testable task).
- **IDs:** `S6.2.3` means Sprint 6, Chunk 2, Block 3. The website lane uses `W`, e.g. `W2.1.4`.
- **One block = one GitHub issue = about half a day to a day** for one Claude session. One chunk usually becomes one pull request.
- **Every sprint lists:** Goal · Done when (the demo at the end) · Sections involved · Depends on · Chunks and blocks · Docs produced.
- **Tags on blocks:**
  - `FE`: frontend
  - `BE`: backend
  - `DB`: database
  - `DOC`: documentation
  - `DEC`: a decision to make
  - `SPIKE`: a short experiment to remove a risk
  - `OWNER`: needs the owner
  - `TEST`: testing
  - `SEC`: security

## 2. What we are building

StratiqAI is an AI CFO for **companies with CFO-level complexity and no full-time finance leader** (the owner's customer line), pitched as **"continuous AI finance that remembers the why behind every decision."**

**The customer flow (yours, 18 Nov):**
1. A founder visits the **main website**, likes it and fills in the contact or early-access form. The details land in your team's inbox and the admin console.
2. Your team contacts them and closes the deal.
3. The founder gets an **invite link** and sets their own password.
4. **Onboarding:** company details, an optional card for the StratiqAI plan, **one-click QuickBooks** and **one-click Stripe**.
5. A "we're reading your books" screen shows while the first sync runs.
6. The **dashboard**, built from the Nova frontend, with **Nova, the AI CFO**, which answers from the founder's real numbers and remembers their decisions.

## 3. Ground rules (locked)

1. **Authority.** Arnav makes every product decision. The owner (Anshuman) holds the vision; his questionnaire answers, the Metric Source Map and the POC are reference. Ask him only where we don't know.
2. **From scratch.** Never edit, deploy over, migrate or delete the earlier vendors' work: the `stratiqai-app` repo, their Supabase, Vercel and Auth0, and the POC sites. Read it for reference only.
3. **Local first.** Everything is built and proven on your machine first, then on staging (S15), then in production (S16).
4. **Documented in GitHub.** The private repo `ARNAV2684/StratiqAI` is the single home for code and documents. No block is done until its docs are updated.
5. **Nothing is built until "go".**
6. **Feels like home.** The app borrows the structure and words founders know from Stripe and QuickBooks: left sidebar, top search, metric cards with a date range and a previous-period comparison, the same metric names, and drill-down from any number to its rows. It stays far simpler than QuickBooks, leads with the forward-looking runway, and gives founders a reason to visit every day. Borrow patterns and words, never their branding.
7. **Numbers come from one place.** Every number on screen, in email or in chat comes from a saved engine run and can be traced to its source rows. Screens and the AI never calculate.
8. **Plain English first,** the technical term second, the maths on request.
9. **The two Stripes never mix.** Billing (StratiqAI charging the client) and data (reading the client's own Stripe) use separate keys, code, webhooks, tables and screens.
10. **Secure by default.** Row-level security on every table, encrypted connection tokens, an audit log of every change, and least-privilege staff access.

## 4. The six sections

| # | Section | Front / back | Owns |
|---|---|---|---|
| §1 | **Main website** | FE | Story, pages, early-access/contact form UI, SEO, launch |
| §2 | **Client app experience** | FE | Design system, app shell, onboarding screens, dashboard pages, scenarios UI, action required UI, settings |
| §3 | **Accounts, admin and billing** | BE (+ admin FE) | Auth, invites, companies, roles, RLS, leads, admin console, StratiqAI billing, emails |
| §4 | **Data in** | BE | QuickBooks and Stripe connectors, sync jobs, raw store, cleaned ledger, data checks inputs |
| §5 | **Engine** | BE | Metric rules, engine runs, forecasts, scenarios maths, checks, daily email content |
| §6 | **AI CFO and memory** (hero) | BE + chat FE | Grounded chat, number checker, memory capture/recall, morning brief wording |
| M | **Main session** (this one) | all | Decisions, architecture, reviews and merges, owner questions, docs index |

## 5. Target architecture (proposed; open choices are marked DEC)

| Layer | Choice | Why |
|---|---|---|
| Repo | pnpm workspaces + Turborepo (DEC-02) | One repo for app, website and shared packages |
| Client app | Next.js (App Router) + TypeScript + Tailwind (DEC-03) | One app for onboarding, dashboard, admin and API routes; deploys to Vercel |
| Main website | Next.js in the same repo (DEC-04; the alternative is staying on Framer) | Shared design system; forms write straight into Supabase |
| UI kit | Own design system in `packages/ui` on Radix/shadcn primitives (DEC-05). **Since 20 Nov:** the app's screens, look and Nova mascot come from the Nova frontend (`..\stratiqai-frontend\`: React, Tailwind, Three.js, Framer Motion, Recharts), ported into Next.js; Arnav directs the final look (S2) | Accessible building blocks; Arnav's own look |
| Database, auth | Supabase: Postgres, Auth, RLS, pgvector, Vault | You chose Supabase; one place for data, logins and memory search |
| Background jobs | Inngest (recommended), Vercel Workflow or Supabase cron + Edge Functions (DEC-06) | Nightly syncs and 24-month backfills are too long for one web request |
| Connection secrets | Supabase Vault or app-level encryption (DEC-07) | QuickBooks/Stripe tokens are never stored in plain text |
| Stripe one-click | Stripe Connect OAuth (read-only) or a Stripe App install (DEC-08, tested in S0.5.1) | Whichever Stripe allows for reading an existing account |
| QuickBooks | Intuit OAuth 2.0 + Accounting API, ledger report + change feed + webhooks | Owner's Q5 answer: the ledger report drives, P&L checks, the change feed triggers a re-pull |
| AI | Anthropic Claude: Sonnet 5.5 for chat, Haiku 5.5 for background extraction (DEC-10) | Strong tool use and writing |
| Memory search | pgvector + an embeddings provider (DEC-11) | Recall past decisions and context |
| Email | Resend + React Email; also used as Supabase Auth's SMTP (DEC-12) | Invites, daily email, lead alerts |
| Errors / analytics | Sentry (DEC-14); PostHog for product analytics (DEC-13) | Find bugs; measure whether founders come back by choice |
| Hosting | Vercel (app + website), functions in Portland (`pdx1`) next to the database; Supabase cloud in us-west-2 (staging = project `StratiqAI`, created 18 Nov; production later) | You have access; previews per pull request |
| Tests | Vitest (unit and golden numbers), Playwright (end to end), recorded API fixtures | The engine is tested against the signed answer key |

**Repo layout (proposed):**

```
StratiqAI/                   ← private repo ARNAV2684/StratiqAI
  apps/
    app/                     ← client app: (auth) (onboarding) (app) admin  api/
    web/                     ← main website (if DEC-04 = code)
  packages/
    ui/                      ← design system (tokens, components, charts)
    db/                      ← generated Supabase types, typed queries
    connectors/              ← quickbooks/ and stripe-data/ (reading client data)
    billing/                 ← StratiqAI's own billing (never imports connectors)
    engine/                  ← pure TypeScript metric rules, no I/O
    ai/                      ← AI CFO pipeline, tools, number checker, memory
    jobs/                    ← sync, engine runs, checks, emails
    config/                  ← tsconfig, eslint, prettier
  supabase/                  ← migrations, seed, tests (RLS), config
  docs/                      ← everything documented (see section 10)
  CLAUDE.md                  ← rules for every Claude session in this repo
  CHANGELOG.md
```

**How data moves:**

```
QuickBooks ─┐                                         ┌─► Dashboard (reads saved run)
            ├─► Connectors ─► Raw copy ─► Cleaned ledger ─► Engine run (saved, versioned) ─┼─► AI CFO (quotes saved run + memory)
Stripe ─────┘   (nightly + Refresh now)   (+ checks)        ▲                              └─► Action required + daily email
                                                            └── Assumptions & decisions history (Custom scenario, memory)
StratiqAI billing (separate Stripe keys) ─► billing tables ─► who has an active plan
```

## 6. Sprint map

| Sprint | Goal (one line) | Sections | Depends on | Size |
|---|---|---|---|---|
| [**S0**](sprints/S00-home-base.md) Home base | Private repo with docs, every account in hand, decisions settled, risky unknowns tested | M | your "go" | 3–5 days |
| [**S1**](sprints/S01-skeleton-that-runs.md) Skeleton that runs | One command starts the whole product locally, guarded by tests and CI | M, §2, §3 | S0 | 1 week |
| [**S2**](sprints/S02-the-frontend-nova-based-directed-by-arnav.md) The frontend, Nova-based, directed by Arnav | Nova's screens, look and mascot ported into the real app; every frontend piece (app, onboarding, admin, website) reviewed and redone the way Arnav directs; nothing deleted until he decides | §2, §1, §6, §3 | S1 | Arnav sets the pace |
| [**S3**](sprints/S03-accounts-invites-and-the-admin-console.md) Accounts, invites, admin | A lead goes from the website form to a client who set their own password and landed in the app | §3, §2 | S1 (S2 for look) | 1 week |
| [**S4**](sprints/S04-onboarding-and-billing.md) Onboarding and billing | A new client completes onboarding on test data; billing kept apart from connectors | §2, §3 | S3 | 1 week |
| [**S5**](sprints/S05-one-shape-for-data.md) One shape for data | Canonical schema, raw store and metric map agreed; practice company and answer key ready | §4, §5 | S0 spikes | 1 week |
| [**S6**](sprints/S06-live-stripe.md) Live Stripe | One click connects Stripe; 24 months load; changes arrive nightly and on demand | §4 | S4, S5 | 1–1.5 weeks |
| [**S7**](sprints/S07-live-quickbooks.md) Live QuickBooks | One click connects QuickBooks; 24 months load; edits and deletes flow; totals match QuickBooks | §4 | S4, S5 | 1.5–2 weeks |
| [**S8**](sprints/S08-engine-v1-one-set-of-numbers.md) Engine v1 | Every agreed metric calculated once per run, saved forever, matching the answer key | §5 | S5 (fixtures) | 1.5 weeks |
| [**S9**](sprints/S09-dashboard-on-real-numbers.md) Dashboard on real numbers | The familiar dashboard shows the saved run with drill-down, matching Stripe and QuickBooks or explaining why | §2, §5 | S2, S8 (S6/S7 for live) | 1–1.5 weeks |
| [**S10**](sprints/S10-scenarios-and-financial-memory.md) Scenarios and financial memory | Try a Custom scenario, save it with a reason, see every past change | §5, §2 | S8, S9 | 1 week |
| [**S11**](sprints/S11-grounded-ai-cfo-chat.md) Grounded AI CFO | Answers only from saved numbers, cites sources and data age, says what it doesn't know | §6 | S8 | 1.5 weeks |
| [**S12**](sprints/S12-memory-that-compounds-the-hero.md) Memory that compounds | Remembers decisions, plans and context, shows what it remembers, answers better over time | §6 | S10, S11 | 1.5 weeks |
| [**S13**](sprints/S13-watch-action-required-and-the-morning-email.md) Watch | Nightly checks fill Action required; one morning email with new High/Medium items | §5, §2, §3 | S6, S7, S8 | 1 week |
| [**S14**](sprints/S14-hardening-and-trust.md) Hardening and trust | Security, privacy, audit and reliability fit for a real company's books | M, all | S3–S13 | 1 week |
| [**S15**](sprints/S15-staging-the-back-test-and-the-owners-test.md) Staging and owner's test | Full product on staging passes the back-test and the owner's own test | M, all | S14 | 1–2 weeks |
| [**S16**](sprints/S16-first-real-founder.md) First real founder | Intuit production approval and Stripe live in hand; first design partner using V1 | M, all | S15, Intuit approval | 1 week + waiting |
| [**W1**](sprints/W1-story-and-structure.md) Website story | New site map, message and wireframes approved, honest about V1 | §1 | S0 | 1 week (parallel) |
| [**W2**](sprints/W2-build-the-new-site.md) Build the site | New site built locally; early-access form feeds the admin console | §1, §3 | W1, S3 for the form API | 1.5 weeks (parallel) |
| [**W3**](sprints/W3-launch-the-site.md) Launch the site | New site live, Framer retired, links and SEO intact | §1, M | W2, owner DNS | 2–3 days |

## 7. Timeline with parallel lanes (estimate, one builder + Claude sessions)

```
Week:          1    2    3    4    5    6    7    8    9    10   11   12   13   14   15   16   17
Foundations   S0   S1   S2═══S2
Accounts                      S3   S4
Data shape                              S5
Lane A data                                  S6═══S6   S7═══S7═══S7
Lane B brain                                 S8═══S8═══S10  S9═══S9
AI CFO (hero)                                                    S11══S11══S12══S12
Watch, launch                                                                   S13  S14  S15══S16…
Website lane   ·    W1═══W1   W2═══W2═══W2                                           W3
```

- After S5, **Lane A** (live connectors) and **Lane B** (engine, scenarios, AI) run side by side; Lane B starts on the practice-company fixtures.
- The website lane runs alongside from week 2 and launches when the app is ready for real founders (or earlier, if you decide).
- **Build order after stabilization (Arnav, 19 Nov 2026):** one sprint at a time, no parallel lanes: S8 → S9 → S10 → S6 → S7 → S11, then S12 onward in number order. The engine, dashboard and scenarios come first on the practice company; live connectors follow. The lanes above are the original estimate, kept for reference. Code built early for S6, S7, S8 and S11 waits on `parked/*` branches until its sprint merges it (stabilization ST5).
- **Order from 20 Nov 2026 (Arnav):** walk every sprint in number order, S0 → S1 → S2 → S3 → …, briefing the finished ones and explaining the rest before "go" ([`08`](08-how-we-work-sprint-by-sprint.md)). Arnav controls the flow. The recommended order, chunk by chunk, is in [`09-recommended-flow.md`](09-recommended-flow.md). It suggests one break: if the Stripe Connect and Intuit accounts aren't ready at S6, do S8 → S9 → S10 first. The 19 Nov order above is kept for reference.
- **Long-lead item:** Intuit's production approval. It starts in S0 (S0.2.5) because real QuickBooks companies can't connect without it.

## 8. Decisions

### Locked

| ID | Decision | Date |
|---|---|---|
| L1 | Build from scratch; earlier vendors' work is reference only and never touched | 18 Nov |
| L2 | Arnav holds product authority; owner answers are reference | 18 Nov |
| L3 | Customer flow: website → contact → team closes → invite link → onboarding → one-click connectors → dashboard | 18 Nov |
| L4 | Onboarding and dashboard are one app with one login; the website is separate | 18 Nov |
| L5 | Invite link; the client sets their own password | 18 Nov |
| L6 | One-click Stripe in V1 (replaces the owner's Q15 pasted key) | 18 Nov |
| L7 | Billing Stripe and data Stripe are fully separate | 18 Nov |
| L8 | Six sections plus the main session | 18 Nov |
| L9 | "Feels like home" design rule | 18 Nov |
| L10 | Supabase for data and auth, Vercel for hosting, local first | 18 Nov |
| L11 | Private repo `ARNAV2684/StratiqAI` on Arnav's account; everything documented there | 18 Nov |
| L12 | ~~The Nova frontend is a version-1 reference only; the app gets a new design~~ **Replaced by L15 on 20 Nov** | 18 Nov |
| L13 | Engine rules follow the questionnaire answers wherever they differ from the Metric Source Map: MRR from subscription invoice lines net of discounts; projected runway is the headline, with current runway beside it; projection starts from the last 3 complete months; four burn names (Q7); 24-month monthly forecast; growth caps of 20% then 10%; Base/Best/Worst plus a chart-only Custom; every engine run saved; first load of 24 months, sync once a night plus Refresh now; USD only | 14 Nov |
| L14 | Runway is shown under 6 months of history with a lower-confidence warning; the look-alike duplicate window is 10 days | 14 Nov |
| L15 | **Nova is the base of the app.** The Nova frontend (`..\stratiqai-frontend\`, Arnav's own YC demo work, not vendor work) is ported into `apps/app` and wired to the real engine and data. Its in-browser maths and sample numbers are not ported (rule 7) | 20 Nov |
| L16 | **Arnav directs the frontend.** Everything built so far (website, app look and components, screen specs, prototype, admin console screens) is kept, not deleted, until Arnav opens each piece and decides: keep, change, replace with Nova, or retire. He gives every piece his own touch | 20 Nov |
| L17 | **The AI CFO is called Nova** (the name half of DEC-15) | 20 Nov |
| L18 | **Positioning A:** "The AI CFO for founders who don't speak finance. It remembers why you decided, and shows how often it was right." (Arnav chose "A: non-finance founders (Recommended)"; block W1.4.1) | 20 Nov |
| L19 | **Simple hires are in V1:** Custom gets a hire input (how many people, monthly cost each, start month); the engine adds the cost from that month on (Arnav chose "Yes, a simple hire input (Recommended)"; blocks S8.8.7, S10.6.4–S10.6.6) | 20 Nov |
| L20 | **One runway item is in V1:** when projected runway moves by a month or more between nightly runs, a Medium item appears and goes in the morning email. Fixed rule, no AI (Arnav chose "Yes, one runway item (Recommended)"; block S13.5.6) | 20 Nov |

### Open (decide in S0 unless marked)

| ID | Question | Recommendation | Decide by |
|---|---|---|---|
| DEC-01 | Repo name | **Done 18 Nov: you created `ARNAV2684/StratiqAI` (private)** | Done |
| DEC-02 | Monorepo tooling | pnpm + Turborepo | S0 |
| DEC-03 | App framework | Next.js App Router | S0 |
| DEC-04 | Main website: rebuild in code or redesign in Framer | Code, in the same repo (shared design system, form goes straight to Supabase) | W1 |
| DEC-05 | UI building blocks | Tailwind + Radix/shadcn primitives under our own design system | S0 |
| DEC-06 | Background job runner | Inngest (runs fully locally, retries, steps, schedules); otherwise Vercel Workflow | S0 |
| DEC-07 | How connection tokens are encrypted | Supabase Vault (accepted 19 Nov, ADR-0021) | S1 |
| DEC-08 | Stripe one-click method | Decided by spike S0.5.1 | S0 |
| DEC-09 | One StratiqAI Stripe account for billing and the Connect platform, or two | At minimum separate restricted keys and webhook endpoints; two accounts if you want a hard wall | S0 |
| DEC-10 | AI models | Claude Sonnet 5.5 (chat), Haiku 5.5 (background) | S0 |
| DEC-11 | Embeddings for memory search | Pick in a short spike in S12 | S12 |
| DEC-12 | Email provider | Resend | S0 |
| DEC-13 | Product analytics in V1 | PostHog, privacy-friendly settings, no financial data in events | S1 |
| DEC-14 | Error monitoring | Sentry | S1 |
| DEC-15 | AI CFO name and persona ("Nova" or new); voice in V1 or later | **Name decided 20 Nov: Nova (L17).** Still open: the persona, the mascot (Holo Tally in Gold in the YC demo), and whether Nova speaks in V1 (the YC demo used an ElevenLabs voice). **Voice decided 21 Nov: Nova speaks in V1, on by default with mute (S2.8.7); the website no longer says otherwise ("Yes, remove it").** | S2 |
| DEC-16 | Plans and prices; is a card required at onboarding | The site today: Design Partner $260, Early Bird $280, Standard $400/month; card optional | S4 (needs owner) |
| DEC-17 | Domains: stratiqai.ai for the site, app.stratiqai.ai for the app | As written (needs owner for DNS) | W1 |
| DEC-18 | CSV file upload as a fallback in V1 | No; connectors only | S5 |
| DEC-19 | Who owns the cloud accounts (owner's Q22 said company-owned under info@) vs the repo on your account | Company owns Supabase, Vercel, Stripe, Intuit and the domain; agree a repo handover plan | S0 (owner) |
| DEC-20 | Open Metric Source Map items: D4, D5, D8, D9, the short-history growth formula, and the map-only metrics (estimated cash today, cash-out date, 30-day burn window, driver drill-down, Stripe collections and fees, tie-out checks) | Decide each in S5 with the owner where needed | S5 |

## 9. Questions for the owner (Friday 20 Nov call)

1. Plans, prices and design-partner discounts for V1 billing; is a card required? (DEC-16)
2. Domain and DNS: who controls stratiqai.ai, and can we add app.stratiqai.ai? Who owns the Framer site? (DEC-17)
3. Intuit developer account and production app review: company details, who signs, start now. (S0.2.4–5)
4. Stripe platform (Connect) profile for one-click Stripe: business details and approval. (DEC-08)
5. Company-owned accounts (his Q22) vs the repo on your account: agree the handover. (DEC-19)
6. When will he sign off the practice company's answer key? (his Q19)
7. Website claims to drop or fix: SOC 2 dates (Q3 2026 vs Q3 2027), Plaid / Google Sheets / Excel, Risk Radar, "50+ founders", "V1 launches August 2026". (W1)
8. The AI CFO's name and voice. **20 Nov: you named it Nova for V1**, and the app is built from your Nova frontend. Tell him, and ask about voice. (DEC-15)
9. Legal: privacy policy and terms (NeuraCraft LLC), the new subprocessors list, a DPA for design partners. (S14)
10. The open Metric Source Map items. (DEC-20)
11. Who is the first design partner, and what is their stack? 2 of 3 signed LOIs are India-based on Razorpay, which is after V1.

## 10. Documentation map (inside the repo)

```
docs/
  README.md                 ← index of everything
  plan/                     ← this master plan, how-we-work, definition-of-done
  decisions/                ← ADR-0001… one file per decision (locked and open)
  architecture/             ← system map, data flow, sequence diagrams (invite, connect, nightly sync, engine run, chat)
  data/                     ← canonical schema, data dictionary, metric source map (machine-readable), answer key
  design/                   ← vision, principles, familiarity study, design system, screen specs
  engine/                   ← one page per metric: rule, inputs, edge cases, golden test
  ai/                       ← AI CFO prompts, tools, checker rules, memory model, eval results
  runbooks/                 ← local setup, access register, connect sandboxes, rotate keys, incidents, restore
  security/                 ← threat model, RLS matrix, SOC 2 checklist, data handling, subprocessors
  sprints/                  ← one log per sprint: what shipped, demo link, decisions, plan changes
  reference/                ← owner answers, metric source map export, track notes, website audit, Lucid links
CHANGELOG.md                ← one entry per sprint
CLAUDE.md                   ← rules every Claude session follows in this repo
```

## 11. How we work

> **Since 20 Nov 2026, [`08-how-we-work-sprint-by-sprint.md`](08-how-we-work-sprint-by-sprint.md) comes first:** one session, one sprint at a time, in number order, with "go" and "Move to the next sprint" as the only controls. The "one session per section" line below is replaced by it.

- **Sessions:** this main session decides, reviews and merges. Each section runs as its own Claude session per sprint, working only on its blocks.
- **GitHub:**
  - milestones = sprints
  - issues = blocks
  - labels = section (§1–§6) + tags (FE, BE, DB, DOC, DEC, SPIKE, OWNER, TEST, SEC)
  - a Project board: Backlog → This sprint → In progress → In review → Done
- **Branches and PRs:** one branch per chunk (`s6-2-stripe-first-load`). A PR is reviewed in the main session; CI must be green; the PR template asks "docs updated?".
- **Sprint ritual:**
  1. **Plan:** issues created for the sprint's blocks.
  2. **Build.**
  3. **Demo:** the "Done when" list, shown live or recorded.
  4. **Log:** `docs/sprints/Sx.md`, a CHANGELOG entry and plan changes.
- **Definition of done:**
  - **Block:** code + tests + docs updated + runs locally with one command + no secrets in the repo.
  - **Chunk:** merged PR with green CI.
  - **Sprint:** every "Done when" item demoed + sprint log written.

## 12. How we'll know V1 works

| Measure | Target |
|---|---|
| Time from invite to first real numbers on the dashboard | Under 15 minutes (excluding a long first sync, which emails when done) |
| Numbers traceable to source rows | 100% |
| Engine vs signed answer key | 100% match (agreed tolerance: to the cent) |
| AI answers passing the number checker first time | 95%+; 100% of shown answers are checked |
| Nightly sync success | 99%+ of nights; every failure becomes a High item |
| Founders who come back without an email nudge | Tracked from day one; target set after the first design partners |
| First-look test: find cash, runway and MRR unaided | Under 10 seconds each |

## 13. Risks

| Risk | Effect | What we do |
|---|---|---|
| Intuit production approval takes weeks | Real founders can't connect QuickBooks | Start in S0; build and test on the sandbox meanwhile |
| Stripe may not allow one-click read access the way we want | One-click Stripe blocked | Spike in S0; fallback is a guided restricted-key paste (the owner's Q15) |
| The Stripe sandbox may not hold 24 months of back-dated history | Practice company incomplete | Spike in S0; fall back to fixtures for history plus live sandbox for recent months |
| Our MRR differs from the MRR Stripe shows | Founders lose trust | Reconciliation note on every revenue number (S8.6) |
| The AI states a number that isn't in the run | Wrong advice | Number checker blocks it (S11.3) |
| Financial data leak between companies | Fatal | RLS on every table, RLS tests in CI, staff can't see client numbers by default |
| Text inside the data (vendor names, memos) tries to steer the AI | Manipulated answers | Treat data as data; injection tests (S11.7) |
| Long backfills hit serverless time limits | Syncs fail | Step-based job runner (DEC-06), resumable chunks |
| One builder, wide scope | Slips | Lanes in parallel; strict "not in V1" list; weekly sprint logs |
| The repo sits on a personal account while the company owns the rest | Handover friction | DEC-19 agreed early; transfer path documented |

## 14. Not in V1 (parked on purpose)

Bank feeds (Plaid), Razorpay and India, multi-currency maths, the day-by-day runway method, one-off purchases and multi-role hiring plans in scenarios (a simple hire input is in V1 since 20 Nov, L19), "save to base forecast", metric-swing alerts (one "runway moved by a month or more" item is in V1 since 20 Nov, L20), Risk Radar, CSV uploads (DEC-18), a phone line, a native mobile app, multi-company views for accountants.

## 15. Inputs this plan is built on

- Your notebook (13 Nov), your customer flow (18 Nov) and the "feels like home" rule (18 Nov)
- **Your Nova frontend** (31 Oct to 2 Nov): `C:\Users\arnav\Downloads\StratiqAI\stratiqai-frontend\`. It has its own plan, design system ("Console") and backend handoff in its `docs/` folder. The YC demo video is in `..\yc-video\` (`out/stratiqai-yc-demo.mp4`)
- Owner's questionnaire answers, 12 Nov: `C:\Users\arnav\Downloads\StratiqAI_V1_questions_for_the_owner_with_owner_responses.docx`
- Metric Source Map: `C:\Users\arnav\Downloads\StratiqAI_Metric_Source_Map.xlsx`
- V1 Deliverables sheet (Drive, 4 Nov) · V1 Build Plan v2: https://claude.ai/artifact/D2CLMfEM42mq3rAYHhqCij
- Lucid "StratiqAI V1 Field Map" (15 pages): https://lucid.app/lucidchart/a802a8a9-174d-4596-b3fb-0cf1677a1497/edit. It is out of date on Auth0, the pasted Stripe key and the Nova screens.
- Track notes (engine, sample data, brand, architecture, overall): `C:\Users\arnav\AppData\Roaming\Claude\side-session-notes\local_b6c3d144-5ca8-4625-ab0e-3f168932c042\`
- Website audit of stratiqai.ai (18 Nov) and the Stripe sandbox walkthrough (18 Nov), summarised in [`sprints/S00-home-base.md`](sprints/S00-home-base.md), [`sprints/W1-story-and-structure.md`](sprints/W1-story-and-structure.md) and, for the old S2 familiarity study, [`archive/phase-files-2026-11-20/01-foundations-before-frontend-reset.md`](archive/phase-files-2026-11-20/01-foundations-before-frontend-reset.md)
- Source of Truth report (2 Nov): `C:\Users\arnav\Downloads\StratiqAI\StratiqAI_Source_of_Truth_Report.md`
