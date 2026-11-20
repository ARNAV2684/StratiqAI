> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S00-home-base.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S0 · Home base

[Master plan](../README.md) · [All sprints](README.md) · previous: — · next: [S1](S01-skeleton-that-runs.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S0.md` (written during the walk)

## In simple words

Setting up home base before any building: the private GitHub repo with all the documents, every account we need, the big early decisions, a reference library, and small experiments (spikes) to prove the risky parts would work.

## Where it stands (20 Nov 2026)

Done, with blocked items. Waiting on: the Project board (needs the `project` scope on the `gh` login), the Stripe platform account with Connect, the billing Stripe test account, the Intuit developer app, sandbox and production review, and the owner call (20 Nov).

**20 Nov, in the walk:** the walk's setup merged (PR #387). Briefed in [`../briefings/S0.md`](../briefings/S0.md), with 12 flaws. Arnav said "go" to the small document fixes (merged, PR #388), kept the Project board (he ran the command; the board [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2) now holds every open issue, and S0.1.6 is closed), and confirmed he seeded the Stripe sandbox. The owner call is today; its questions are in [`../briefings/S0-owner-call.md`](../briefings/S0-owner-call.md). **Closed in the walk on 20 Nov** (Arnav: "Move to S1"); the blocked items wait on the owner.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | None |
| **Needs from outside** | Arnav's "go". The owner, for the Stripe and Intuit accounts and the owner call. |
| **Sprints that need this one** | [S1](S01-skeleton-that-runs.md), [S5](S05-one-shape-for-data.md), [W1](W1-story-and-structure.md) |

## The plan: goal, demo, chunks and blocks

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
