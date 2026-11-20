> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S00-home-base.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S0 · Home base

[Master plan](../README.md) · [All sprints](README.md) · previous: — · next: [S1](S01-skeleton-that-runs.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Setting up home base before any building: the private GitHub repo with all the documents, every account we need, the big early decisions, a reference library, and small experiments (spikes) to prove the risky parts would work.

## Where it stands (20 Nov 2026)

Done, with blocked items. Waiting on: the Project board (needs the `project` scope on the `gh` login), the Stripe platform account with Connect, the billing Stripe test account, the Intuit developer app, sandbox and production review, and the owner call (20 Nov).

**20 Nov, in the walk:** the walk's setup merged (PR #387). Briefed in [the walk section at the end of this page](#the-walk-briefing-arnavs-words-what-was-done), with 12 flaws. Arnav said "go" to the small document fixes (merged, PR #388), kept the Project board (he ran the command; the board [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2) now holds every open issue, and S0.1.6 is closed), and confirmed he seeded the Stripe sandbox. The owner call is today; its questions are in [Owner call questions](#owner-call-questions-20-nov-2026). **Closed in the walk on 20 Nov** (Arnav: "Move to S1"); the blocked items wait on the owner.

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

---

## The walk: briefing, Arnav's words, what was done

> Since 21 Nov 2026 each sprint has one file, this page (Arnav: "There will be one MD per sprint. S02 is the main MD, and the same goes for later-on sprints."). This section was `briefings/S0.md` until then; the old file is kept in [`../archive/briefings-2026-11-21/`](../archive/briefings-2026-11-21/).

Written 20 Nov 2026, from S0's page, the repo (`main` at `93318de`, plus PR #387), GitHub and the sprint log `docs/sprints/S0.md`.

### In one line

S0 set up the "home" for the whole project: one private GitHub repo holding all the code and documents, the accounts we need, the big early decisions, and a few small experiments. It is **done, with blocked items**. The blocked items are accounts only you or the owner can create, plus today's owner call.

### What this sprint was meant to do (simple words)

Before building anything, get the house in order:
1. **A home:** one private GitHub repo where every piece of code and every document lives.
2. **Keys to every door:** every account we need (Supabase, Stripe, QuickBooks, email, AI), or a named person who will get it.
3. **The big decisions written down:** one page per decision, so nobody argues about them again.
4. **A reference shelf:** the owner's answers, the Metric Source Map, the old website audit, and so on, inside the repo.
5. **Small experiments (spikes):** prove the risky parts would work before building on them.
6. **How we work:** the rules for branches, reviews and "done".

S0 needs no sprint before it. **S1, S5 and W1 need it.** None of S0's blocked items stop S1 to S5: they stop S4's billing (S4.3), live Stripe (S6), live QuickBooks (S7) and the first real founder (S16).

### What was built (and where to see it)

| Chunk | State | What exists | Where |
|---|---|---|---|
| **S0.1** Repo and docs home | Done, except the Project board | The private repo; a `docs/` folder with a page per area; the plan copy; `CLAUDE.md`; 32 labels; 20 milestones (S0–S16, W1–W3); 93 issues for S0–S2's blocks; a pull-request template; `main` protected | github.com/ARNAV2684/StratiqAI · `docs/README.md` |
| **S0.2** Accounts and access | Partly | Ready: GitHub, Supabase cloud `StratiqAI`, the Stripe practice sandbox (read-only), Inngest (local). Missing: Stripe platform account (Connect), billing Stripe account, Intuit app and sandbox, Intuit production review, Anthropic key, Resend. Later: Sentry, PostHog | `docs/runbooks/access.md` (the access register) |
| **S0.3** Decisions | Done, except the owner call | One page per decision (ADR). ADR-0001 is the repo name; L1–L14 → ADR-0002 to 0015; **today L15–L17 → ADR-0035 to 0037**. Of the open questions DEC-01 to DEC-20: 14 decided by you, DEC-20 closed, DEC-11 waits for the S12 spike, DEC-15 half open (persona, mascot, voice), DEC-16, 17 and 19 wait for the owner | `docs/decisions/README.md` |
| **S0.4** Reference library | Done | Owner's answers (12 Nov), the Metric Source Map sheet by sheet, the five track summaries, the website audit, the Lucid field map, the V1 deliverables | `docs/reference/` |
| **S0.5** Spikes | Partly | Stripe one-click and Stripe history answered; the Stripe sandbox checked and kept; both QuickBooks spikes blocked (no Intuit app) | `docs/decisions/spikes/` |
| **S0.6** How we work | Done, rewritten twice | Written in S0; rewritten for one sprint at a time in stabilization (`docs/process/`); since today, `08` comes first and `CLAUDE.md` follows the walk (PR #387) | `CLAUDE.md` · `docs/process/how-we-work.md` |

**What the spikes found:**
- **Stripe one-click (S0.5.1):** a founder can connect Stripe in one click with read-only access (Stripe Connect OAuth). Decided from Stripe's documentation (ADR-0022). The real click-through is still untested, because it needs a separate StratiqAI "platform" Stripe account.
- **Stripe history (S0.5.3):** Stripe won't let us back-date test data. So the practice company's first 23 months are files shaped exactly like Stripe's data (fixtures), and the live sandbox supplies the latest month.
- **The Stripe sandbox (S0.5.5):** keep it exactly as it is. It plays the practice founder's own Stripe: 12 customers, 10 active subscriptions, MRR $17,200, pending balance $32,840.40. Nobody knows who filled it with data.
- **QuickBooks (S0.5.2, S0.5.4):** blocked until the Intuit developer app and sandbox exist. A plan is written, and the connector was built against fixture files (parked until S7).

### How it works (simple words, no jargon; the technical name in brackets)

- **The repo is the filing cabinet and the workshop.** Code and documents sit together, so a change and its explanation travel as one.
- **Your master plan stays on your laptop.** A copy script (`pnpm docs:mirror-plan`) copies it into the repo's `docs/plan/` so GitHub has it too. Since today, it also copies the sprint pages, these briefings and the archive.
- **Every change is proposed, checked, then accepted.** It goes on its own branch as a proposed change (a pull request). A robot (CI) then runs every check: tidy formatting, code rules, type checks, tests, a secret scan (gitleaks), database tests on a throwaway database, a build and browser tests. `main` refuses any change until that check (`checks`) is green, even from you as admin.
- **Decisions are one page each** (ADR), with your words quoted and the date. Superseded decisions are marked, never deleted.
- **Secrets never enter the repo.** They live in `..\.secrets\local.env` beside it. A scanner blocks any commit that looks like a key, and CI scans again. Set today: the Stripe sandbox key and the two Supabase cloud keys. Empty: Anthropic, Intuit, Stripe Connect, Stripe billing.
- **Work items are GitHub issues** (one per block), grouped by sprint (milestones) and tagged by section and type (labels). Blocked ones carry `blocked` plus `needs-arnav` or `needs-owner`, and say who unblocks them.

### Flaws and loose ends (each with a recommended fix)

**Waiting on you or the owner (I can't fix these):**

| # | What's missing | Blocks | Recommended fix |
|---|---|---|---|
| F1 | **Project board** (S0.1.6): the GitHub login lacks the `project` permission (it has `gist`, `read:org`, `repo`, `workflow`) | Nothing: milestones and labels already show the same thing | **Retire the board.** With one sprint at a time, milestones plus these briefings do the job. If you want it, run `gh auth refresh -h github.com -s project` and I create it |
| F2 | **Owner call** (S0.3.3, today) | DEC-16 prices (S4), DEC-17 domains (W3), DEC-19 who owns the cloud accounts (S15) | After the call, give me his answers; I record each as an ADR and update the owner questions. The 11 questions, with defaults, are in `docs/decisions/owner-questions.md` |
| F3 | **Stripe platform account with Connect** (S0.2.2; the live half of S0.5.1) | S6 | A separate Stripe account in test mode, Connect turned on; its client ID and secret key go in `..\.secrets\local.env`. Ask the owner on the call who creates it. Not urgent before S6 |
| F4 | **Billing Stripe test account** (S0.2.3) | S4.3 | A second Stripe test account, just for StratiqAI charging clients (DEC-09); keys into the secrets file. Needed by S4 |
| F5 | **Intuit developer app, sandbox and production review** (S0.2.4, S0.2.5) | S7, S16 | Owner, with the company email. The production review takes weeks, so ask him to start it on today's call |
| F6 | **Who filled the Stripe sandbox with data** (S0.5.5) | Nothing | Tell me who did (you, the owner or the earlier vendors); I note it on the spike page |

**Small fixes I can make on "go" (documents only):**

| # | Flaw | Recommended fix |
|---|---|---|
| F7 | The access register still says the local Docker database is used "for development and all tests". Since 19 Nov the rule is the opposite: the database is the cloud project, and Docker is for CI only (lesson E07) | Correct that row, and mark Anthropic (S11) and Resend (S3.5) with the sprint that needs them |
| F8 | `PROGRESS.md` says only the Stripe sandbox key is set. The two Supabase cloud keys are set too | Correct the line (names only, never values) |
| F9 | Your master plan README still says "the mirror script copies only top-level files today, so the new session extends it first". That's done now (PR #387) | Change the sentence to say it's done. It's your README, so it needs your OK, which this "go" would give |
| F10 | The plan's DEC-07 row mentions "an S0 spike" for encrypting connection tokens that never existed. ADR-0021 accepted Supabase Vault anyway | Remove the spike mention from the README's DEC-07 row (same OK as F9) |
| F11 | Two plan pages disagree on the staging database. S0.2.6 says the `StratiqAI` project in your org is staging; S15.1.1 says staging is a new project in the company's org | No change now: it's DEC-19, for the owner call. Until then, `StratiqAI` in your org is staging. I note it in both places after the call |
| F12 | The S0 sprint log (`docs/sprints/S0.md`) doesn't mention the walk or today's setup | Add a short "20 Nov" note pointing to this briefing and PR #387 |

### What Arnav needs to decide or provide

1. **"go"** for the small fixes F7–F10 and F12 (one small pull request), or **"Move to the next sprint"** to leave them noted here.
2. **The Project board:** retire it, or refresh the GitHub permission (F1).
3. **The owner call:** has it happened? If yes, his answers (F2–F5).
4. **The Stripe sandbox:** who filled it with data (F6).

### Recommended next step

Say "go" for F7–F10 and F12: a small change, documents only, one pull request. The account items (F2–F5) wait on you and the owner and don't block S1 to S5. Then "Move to the next sprint" takes us to S1 · Skeleton that runs.

### Arnav's words (filled in during the talk)

**20 Nov 2026, the walk's setup (Step 1), answered as multiple choice:**
- How questions are asked: "ask me questoinn in mcq format update this also in your memory". Since then every question is multiple choice, and saved in Claude's memory.
- Build the Step 1 setup now? **"go"**
- Copy the plan's `archive\` folder into the repo too? **"Copy archive too (Recommended)"**
- Whose are `ai-orb\` and `demo-analysis\`? "Both are mine. The AI orb, which I have made, was the AI orb which we are using for the YC demo and which is the part of the demo thing which I rebuilt. Both are mine. The Nova is just the AI orb, which is the Nova, the static AI frontend, and the demo analysis is the YC. It was for the Y Combinator video which we submitted."
- When do the screens switch from "AI CFO" to "Nova"? **"In S2 (Recommended)"**

**20 Nov 2026, after this briefing, answered as multiple choice:**
- Fix F7, F8, F9, F10 and F12 now? **"go"**. This is also your OK for the two sentences in your master-plan README (F9, F10).
- The Project board (F1): "keep it and give me command and steps I will run the command"
- The owner call (F2): "yes give me questions what i want from him in simple words my meeting from him is today". The call is later today; the questions in simple words are in [the owner call questions](S00-home-base.md#owner-call-questions-20-nov-2026).
- Who filled the Stripe sandbox with data (F6): **"I did"**
- After running `gh auth refresh -h github.com -s project` (`gh auth status` then listed the `project` scope): **"Board command done"**
- Asked "What next for S0?" with "Move to S1" or "Owner answers first" as the choices: **"Move to S1"**, taken as "Move to the next sprint". S0 closed in the walk on 20 Nov; its blocked items (F2–F5, F11) stay open until the owner call and the accounts.
- Asked about the overnight sprint folder: "There is one more sprints folder which is of overnight sprint why it is there". It is the repo's logbook, `docs/sprints/`, which the plan asks for. Asked whether to add a note telling the folders apart: **"Add the note"**

### Done after "go" (filled in while building)

**The walk's setup (S0.6 and S0.3.1), branch `s0-6-walk-setup`, PR [#387](https://github.com/ARNAV2684/StratiqAI/pull/387):**
1. `9f2aa67` · The copy script also copies `sprints\`, `briefings\` and `archive\`, keeping the layout so links work. A missing folder is skipped. Unit test added.
2. `89eb3d5` · The plan copy refreshed: 41 files.
3. `719399e` · `CLAUDE.md`: read `08` and `10` first; the walk; "go" and "Move to the next sprint"; `stratiqai-frontend`, `ai-orb`, `yc-video` and `demo-analysis` listed as your work; the frontend built so far kept until you decide. `docs/process/how-we-work.md` and `docs/README.md` point to `08`.
4. `411cdd9` · ADR-0035 (L15, Nova is the base; replaces ADR-0013), ADR-0036 (L16, you direct the frontend, nothing deleted), ADR-0037 (L17, the AI CFO is Nova; the screens switch in S2), each quoting your words. ADR-0029 narrowed to persona, mascot and voice. `PROGRESS.md`, `CHANGELOG.md`, the ADR index, owner question 8, the design index and the Lucid field map note updated.

Local checks: format, lint (import walls clean), typecheck and every unit test passed.
Numbering: the decisions index had reserved ADR-0035 onwards for Metric Source Map items. Those became ADR-0041 to 0059 in S5, so 0035 to 0037 were free; the note now says so.
**Merged 20 Nov** with a merge commit (`c95c804`) after CI passed; branch deleted.

**The S0 fixes (your "go" after the briefing), branch `s0-walk-fixes`, PR [#388](https://github.com/ARNAV2684/StratiqAI/pull/388):**
- F6: the Stripe sandbox spike page and the access register say you seeded it on 16 Nov, quoting you.
- F7: the access register now says the cloud project is the database (and that its keys are set), the Docker database is CI only, Anthropic is needed by S11 and Resend by S3.5, and locally emails print to the log. The board row says you keep the board.
- F8: `PROGRESS.md` lists the secrets that are set (names only).
- F9, F10: your master-plan README: the mirror sentence says it's done; the DEC-07 row no longer mentions a spike that never existed.
- F12: the S0 sprint log has a "20 Nov" note.
- Also: S0's "where it stands" (sprint page) and `09`'s S0 rows updated; the plan copy refreshed, so these briefings reach the repo.
- **Merged 20 Nov** with a merge commit (`63b9195`) after CI passed; branch deleted.

**F1, the Project board (after you ran the command):**
- Created [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2): private, linked to the repo, with a Board view and the five columns Backlog → This sprint → In progress → In review → Done.
- All 205 open issues are on it: S0's 9 in "This sprint", the other 196 in "Backlog". GitHub's automation had moved 6 old S2 spec issues (#87–#92) to "In progress", because they link to an already-merged pull request, so I moved them back to "Backlog".
- GitHub's built-in automations are on: closed or merged → Done, a linked pull request → In progress.
- Issue #7 (S0.1.6) is closed, quoting you. Your unused "untitled project" (#1, 9 June) is left alone.

**Something went wrong, and was fixed (lesson E20):** the plan-copy refresh in #387 broke `scripts/gh/create-sprint-issues.mjs`. It read the blocks from the phase files `01`–`07`, which are now short index pages. A dry run caught it before any sprint needed it.
- The fix: the script reads each sprint's page in `docs/plan/sprints/` and puts new issues on the board. Its dry-run summary now tells the truth: it used to count "would create" as "already existed".
- Proof: the dry runs of all 19 sprints match this morning's version line for line.
- Branch `s0-1-6-project-board`, with the board notes in `docs/process/how-we-work.md`, `PROGRESS.md`, the access register, the S0 log and `CLAUDE.md`.
- **The sprints folders note (your "Add the note"):** `docs/sprints/README.md` now opens by saying it is the logbook (what actually happened), not the plan's sprint pages (`docs/plan/sprints/`) or these briefings. Same branch and PR (#389).
- **Found for S2:** 15 of the new S2 page's 24 block IDs already belong to old S2 issues with different text, so the script would skip them. Noted on S2's page, for you to decide when S2 starts.

### Left open

- **F2–F5, the owner call (today):** questions in [the owner call questions](S00-home-base.md#owner-call-questions-20-nov-2026). Send me his answers afterwards.
- **F11, the staging database:** settled by his answer on account ownership (DEC-19).
- Then "Move to the next sprint" takes us to S1.

### Owner call questions (20 Nov 2026)

> Was `briefings/S0-owner-call.md`: "Owner call with Anshuman · Fri 20 Nov 2026 · what to ask, in simple words".

**How to use this page:** go top to bottom. Part 1 is what to tell him. Part 2 is what only he can start, and it is the most urgent. Part 3 is what he decides, and Part 4 is what he signs off. Write his answer under each one, then send me the answers (paste them, or tell me). I record each one as a decision page with his words, and update the plan.

---

#### Part 1 · Tell him (no answer needed)

1. **The AI CFO is called Nova.** The app is being built from my own Nova frontend, the one in our YC demo video.
2. **All the open Metric Source Map questions are decided** (19 Nov). Two to mention:
   - an unpaid invoice that Stripe gives up on still counts in MRR while the subscription is active;
   - the Best and Worst cases say in plain English when a growth rate comes from the company's full history.
3. **How we build now:** one step at a time, and nothing is built until I say go.

#### Part 2 · Things only he (or the company) can start: the most urgent

4. **QuickBooks (Intuit).** Can you create an Intuit developer account with the company email, make an app, and add a test company (sandbox)? And can you **start Intuit's production review today**? It takes weeks, and real founders can't connect QuickBooks without it. Who signs for the company?
   - *Why:* live QuickBooks (S7) and our first real founder (S16) wait on this.
   - His answer:

5. **Stripe "platform" account.** Can the company open a second Stripe account, in test mode, with **Connect** turned on? It's what lets a founder connect their own Stripe in one click. Stripe asks for business details to approve it.
   - *Why:* live Stripe (S6) waits on this.
   - His answer:

6. **Stripe "billing" account.** Can the company open one more Stripe test account, used only for charging our clients? It must stay separate from the one that reads founders' data.
   - *Why:* billing in onboarding (S4) waits on this.
   - His answer:

7. **Legal papers.** Can NeuraCraft LLC give us a privacy policy and terms of use, approve the list of outside services we use (subprocessors), and a data agreement (DPA) for design partners?
   - *Why:* Intuit's review asks for the privacy policy and terms; we need all of it before real clients (S14).
   - His answer:

#### Part 3 · Things he decides

8. **Prices.** Today's plans are Design Partner $260, Early Bird $280 and Standard $400 a month. Are those right? Any discount for design partners? Must a new client give a card during sign-up, or is it optional?
   - *If no answer:* the card stays optional, and the website keeps the prices hidden.
   - His answer:

9. **The web address.** Who controls stratiqai.ai? Can we use app.stratiqai.ai for the app? Who owns the Framer site and its login?
   - *If no answer:* no changes to the domain.
   - His answer:

10. **Who owns the accounts.** Should Supabase, Vercel, Stripe, Intuit and the domain be in the company's name (info@)? The code is on my GitHub: how and when do we hand it over? Is the "StratiqAI" database project in my account OK as our test database for now?
    - *If no answer:* everything stays on my account.
    - His answer:

11. **Website claims.** Can we drop or fix these? The SOC 2 dates (Q3 2026 or Q3 2027?), Plaid / Google Sheets / Excel, Risk Radar, "50+ founders", "V1 launches August 2026". Also, which of these may stay: the statistics with no source, "lifetime" price promises, "cancel anytime", the promised reply time, the design-partner perks, the team email address, the EULA, the Medium link, and three blog posts on hold.
    - *If no answer:* none of them go on the site.
    - His answer:

12. **Nova's voice.** Should Nova talk out loud in V1, like the voice in the YC demo, or later?
    - *If no answer:* voice comes after V1.
    - His answer:

13. **The first real client.** Who is the first company to use V1, and do they use QuickBooks and Stripe? Two of our three signed letters of intent are Indian companies on Razorpay, which V1 doesn't support.
    - *If no answer:* V1 stays QuickBooks + Stripe, US dollars only.
    - His answer:

#### Part 4 · Things he signs off

14. **The answer key.** When can you check and sign off the practice company's answer key? It's the list of numbers our engine must match exactly.
    - *Why:* the engine (S8) is tested against it.
    - His answer:

---

**After the call:** send me his answers, and anything new he raised. I'll write each one into the plan, with his words and the date.
