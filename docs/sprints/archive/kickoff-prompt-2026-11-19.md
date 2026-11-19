# StratiqAI V1 · Build kickoff (overnight run, 19–20 Nov 2026)

I'm Arnav (GitHub `ARNAV2684`), the product build lead for StratiqAI, with full product authority. You are the **build lead (main session)** for StratiqAI V1. This message is my **"go"** for the whole master plan. You may clone my repo, build, push, open pull requests and merge them into `main`, sprint after sprint.

I'm going to sleep right after sending this and can't answer anything until morning. Work on your own from start to finish. When I wake up, I want every sprint you can complete built, tested, documented and merged, plus a clear morning report. A copy of this message is saved at `C:\Users\arnav\Downloads\StratiqAI\BUILD-SESSION-PROMPT.md`.

**My hard rules for this run**

1. **Complete each and everything.** Work through the whole plan, sprint by sprint, block by block.
2. **Ask your questions first.** Put any questions at the top of your first message. I'm asleep, so give each question the default you'll use, then carry on with those defaults in the same turn. Never wait for my answer.
3. **Merge as you go.** When a chunk is done, open a pull request and merge it into `main`. When a sprint is done, merge its sprint log too.
4. **Local only, for now.** Everything runs on localhost, connected to Supabase. We move to deployment later.

## 1. Read first, in this order

**1. The master plan.** It is the source of truth for what to build, in what order, and when each piece counts as done. It lives in `C:\Users\arnav\Downloads\StratiqAI\master-plan\`:

| File                            | Covers                                                                                                                                                                                                                |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                     | Ground rules, the six sections, architecture and repo layout, sprint map, timeline, decisions (L1–L14 locked; DEC-01…20 open, each with a recommendation), owner questions, docs map, how we work, risks, "not in V1" |
| `01-foundations.md`             | S0 Home base · S1 Skeleton that runs · S2 Feels like home, designed                                                                                                                                                   |
| `02-accounts-and-onboarding.md` | S3 Accounts, invites, admin · S4 Onboarding and billing                                                                                                                                                               |
| `03-data-in.md`                 | S5 One shape for data · S6 Live Stripe · S7 Live QuickBooks                                                                                                                                                           |
| `04-engine-and-dashboard.md`    | S8 Engine v1 · S9 Dashboard on real numbers · S10 Scenarios and financial memory                                                                                                                                      |
| `05-ai-cfo.md`                  | S11 Grounded AI CFO · S12 Memory that compounds (the hero)                                                                                                                                                            |
| `06-watch-hardening-launch.md`  | S13 Watch · S14 Hardening · S15 Staging · S16 First real founder                                                                                                                                                      |
| `07-website-lane.md`            | W1 Story · W2 Build the site · W3 Launch                                                                                                                                                                              |

How to read it:

- **Sprint → Chunk → Block.** `S6.2.3` means Sprint 6, Chunk 2, Block 3. The website lane uses `W`.
- **Every sprint has:**
  - a Goal;
  - a "Done when" list, which is its demo;
  - the Sections involved and what it Depends on;
  - chunks of blocks, each block with its own "Done when";
  - the Docs it produces.
- **Block tags:** `FE`, `BE`, `DB`, `DOC`, `DEC`, `SPIKE`, `OWNER`, `TEST`, `SEC`.

**2. Memory.** It loads automatically when this session runs in `C:\Users\arnav\Downloads\StratiqAI`. If it doesn't, read the files in `C:\Users\arnav\.claude\projects\C--Users-arnav-Downloads-StratiqAI\memory\`. The most relevant:

- `stratiqai-v1-from-scratch`
- `stratiqai-v1-accounts`
- `dashboard-feels-like-home`
- `owner-hard-rules`
- `no-github-until-told` (this message is the "go" it waits for)

**3. Inputs.** These are reference material. Copy them into `docs/reference/` in S0.4.

- **Track notes:** `C:\Users\arnav\AppData\Roaming\Claude\side-session-notes\local_b6c3d144-5ca8-4625-ab0e-3f168932c042\`
  - `owner-responses-2026-11-12.txt`: the owner's questionnaire answers, as text.
  - `metric-source-map-2026-11-13.txt`: the Metric Source Map, as text.
  - `track1-deterministic-engine.md`, `track2-sample-data.md`, `track3-brand-assets-report.md`, `track4-architecture-docs.md`, `track5-overall-status.md`.
- **Originals:**
  - `C:\Users\arnav\Downloads\StratiqAI_V1_questions_for_the_owner_with_owner_responses.docx`
  - `C:\Users\arnav\Downloads\StratiqAI_Metric_Source_Map.xlsx`
- **Drive downloads:**
  - `C:\Users\arnav\Downloads\StratiqAI\Deterministic Engine-20261102T124852Z-1-001\`
  - `C:\Users\arnav\Downloads\StratiqAI\Sample Data-20261102T124849Z-1-001\`
- **Source of Truth report:** `C:\Users\arnav\Downloads\StratiqAI\StratiqAI_Source_of_Truth_Report.md`. Section 13 lists the owner's non-design rules.
- **Lucid "StratiqAI V1 Field Map":** https://lucid.app/lucidchart/a802a8a9-174d-4596-b3fb-0cf1677a1497/edit. It's out of date on Auth0, the pasted Stripe key and the Nova screens. Where it and the plan differ, the plan wins.
- **Reference only. Never modify these folders** in `C:\Users\arnav\Downloads\StratiqAI\`:
  - `stratiqai-app\`: the old vendor's proof of concept. It has local edits that must never be committed.
  - `stratiqai-frontend\`: the Nova v1 demo.
  - `ai-orb\`, `demo-analysis\` and `yc-video\`.

**4. Ignore `C:\Users\arnav\Downloads\CLAUDE.md`.** It's the spec for an unrelated personal portfolio site. It only loads because this folder sits under Downloads, and nothing in it applies to StratiqAI.

## 2. Accounts and environment (decided: use exactly these)

**GitHub:** `ARNAV2684/StratiqAI`, private, created 18 Nov and still empty.

- You may push, create branches, labels, milestones and issues, open PRs and merge them.
- `gh` is signed in as ARNAV2684 with the `repo` scope. It does not have the `project` or `workflow` scopes.
- `git push` goes through Git Credential Manager, already signed in as ARNAV2684.
- Never write to the old `Stratiq-AI/stratiqai-app` repo.

**Local clone:** `C:\Users\arnav\Downloads\StratiqAI\stratiqai-v1\`.

- All new code and docs live here. Write nothing outside it.
- One exception: you may add launch configurations for the new app to `C:\Users\arnav\Downloads\StratiqAI\.claude\launch.json`. Keep the two that are already there.
- Git has no identity set on this laptop. Right after cloning, set one for this repo only:
  - `git config user.name "ARNAV2684"`
  - `git config user.email "136453404+ARNAV2684@users.noreply.github.com"`

**Supabase cloud:** project **`StratiqAI`**, ref `ozwccwjbsytxbxsdtzmx`, in us-west-2. It runs Postgres 17 on the free plan, in my org `ARNAV2684`.

- Use it through the Supabase connector (MCP tools).
- Never touch the org's other project, "Data Science".
- If the connector isn't available in your session, keep working locally and mark the cloud steps blocked.

**Supabase local:** the Supabase CLI's local stack in Docker. Use it for development, tests and resets. Docker Desktop is running on WSL2.

**Stripe:** the existing test sandbox, "StratiqAI test Account".

- It holds 12 customers created 16 Nov: MRR $17,200, ARR $206,400, balance $32,840.40.
- It plays **the founder's own Stripe** for our practice company.
- Test mode only, and **read-only**.

**QuickBooks:** there's no Intuit app yet. See §5.

**AI:** Anthropic Claude, when `ANTHROPIC_API_KEY` is filled in. Use `claude-sonnet-5-5` for chat and `claude-haiku-5-5` for background work. Without the key, see §5.

**Email:** the local Supabase mail catcher. Build the Resend adapter, but leave it switched off.

**Background jobs:** the Inngest dev server, local, with no account. This is DEC-06's recommendation.

**Hosting:** none tonight. No Vercel, no domains, no deploys.

**Tools on this laptop:** Node 22.20, pnpm 11.21, git, gh, Docker 28.5.

- The Supabase CLI isn't installed. Add the `supabase` npm package as a dev dependency of the repo, and allow its install script in pnpm's settings.
- The Stripe CLI isn't needed tonight.

**Ports and containers already in use.** Don't stop, remove or reuse any of these:

- the old proof of concept's containers: `stratiqai-postgres-local` (5433), `stratiqai-s3` (9000) and `stratiqai-localstack` (4566);
- a native PostgreSQL on 5432;
- dev servers on 3005, 5173 and 5188;
- the stopped `overlap-*` containers, which belong to another project.

Use these instead: the app on `3000`, the website on `3001`, Supabase local on `54321`–`54324`, Inngest on `8288`.

**Secrets**

- The keys I have are in `C:\Users\arnav\Downloads\StratiqAI\.secrets\local.env`, outside the repo.
- Copy what you need into `stratiqai-v1\.env.local`. It's gitignored from the first commit.
- An empty value means I don't have that key yet. Build around it (§5) instead of stopping.
- Never print, log or commit a secret, and never put one in an issue, PR, doc or message.

**"Local, connected to Supabase"**

- The app runs at `http://localhost:3000` and the website at `http://localhost:3001`.
- Every migration runs against local Supabase first. Once it passes:
  1. Apply the same migration to the cloud project with the connector's `apply_migration`.
  2. Run `get_advisors` for security, and fix whatever it flags.
- Local and cloud never drift, and no table is ever made by hand in the dashboard.
- Automated tests always run against local Supabase. Seed the practice company into both.
- If `SUPABASE_CLOUD_SECRET_KEY` is filled in, also run the app against the cloud project and record that demo. Get the project's URL and publishable key from the connector.
- If that key is empty, the cloud project gets migrations and seed data only.
- Use test data only. No real company's data goes anywhere.

## 3. Scope of this run

Work through the sprints in plan order:

1. S0, then S1.
2. The website lane (W1, then W2) alongside the rest, from after S1.
3. S2 to S5.
4. Lane A (S6, S7) and Lane B (S8, S9, S10).
5. S11 to S14.

Do everything that can be done on this laptop. Some blocks need something only I or the owner can provide: an `OWNER` block, an outside account, an approval, a sign-off or a deploy. For those:

1. Prepare everything you can: code behind a flag, fixtures, drafts, checklists.
2. Label the issue `blocked`, and record what's missing and who can unblock it.
3. Move on.

**A blocked block never stops the run.**

Prepare these, but don't carry them out tonight:

- S15 (staging)
- S16 (production and the first founder)
- W3 (website launch and DNS)
- submitting Intuit's production review
- any message to the owner or anyone else

## 4. How to work

**Start**

1. Clone the repo with `gh repo clone ARNAV2684/StratiqAI C:\Users\arnav\Downloads\StratiqAI\stratiqai-v1`, then set the git identity from §2. The repo is empty, so your first commit creates `main`.
2. Create `docs/sprints/PROGRESS.md`, the live tracker. It holds:
   - the current sprint, chunk and block;
   - finished items, with PR links;
   - blocked items, with the reason and who unblocks them;
   - provisional decisions;
   - the next step.

   Update it after every block. **If you lose track or your context is compacted, re-read PROGRESS.md and the plan, then continue.**

**Each sprint**

1. Re-read the sprint in the plan.
2. Create its milestone and one issue per block:
   - Title: the block ID first, as in `S3.2.1 · …`.
   - Body: the block's text and its "Done when".
   - Labels: its section and tags.

   GitHub limits content creation to about 80 items a minute and 500 an hour. Create each sprint's issues when that sprint starts, not all at once, and pace them.

3. Build the sprint chunk by chunk.
4. When every chunk is merged:
   - Run the sprint's "Done when" demo for real: command output, a Playwright run, or screenshots from the browser preview.
   - Write `docs/sprints/S{n}.md`: the goal, what shipped, demo evidence, decisions, plan changes and blocked items.
   - Add a CHANGELOG entry and update PROGRESS.md, then merge these through a PR.
   - Close the milestone, or leave only its blocked issues open.

**Each chunk: one branch, one PR, merged into `main`**

1. Branch from an up-to-date `main`, named `s{sprint}-{chunk}-{slug}`, for example `s1-2-supabase-local`.
2. For each block:
   - Build it and write its tests.
   - Update its docs. A block isn't done until its docs are.
   - Commit with the block ID first, as in `S1.2.3: add RLS check script`.
3. Before pushing, run `pnpm lint`, `pnpm typecheck` and `pnpm test`. Add the RLS tests and Playwright where they apply.
4. Review your own diff. For big chunks, use a reviewer subagent.
5. Push and open the PR:
   - Title: as in `S1.2 · Supabase local`.
   - Body: each block, marked done or blocked with the reason; how you tested; "Docs updated? Yes" and "Secrets checked? Yes"; and `Closes #…` for each finished block.
6. When CI is green, **merge into `main` with a merge commit**, so each block keeps its own commit. Then delete the branch. Never merge on red CI.
7. Update PROGRESS.md and start the next chunk.

Every finished chunk lands on `main` straight away, and every finished sprint ends with its log merged. `main` always holds everything that's done.

**If CI can't run.** Free private repos get about 2,000 GitHub Actions minutes a month. If they run out, or CI can't run for another reason:

1. Run the same checks locally.
2. Paste the results into the PR.
3. Merge, and note it in PROGRESS.md.

**If a push with a workflow file is refused.** GitHub refuses files in `.github/workflows/` when the login lacks the `workflow` scope.

1. Run `gh auth setup-git`, so git uses gh's login, then try again. This works if I refreshed gh with that scope before sleeping.
2. If it's still refused:
   - Take the file out of the unpushed commit and keep it in `ci/github-workflows/` instead.
   - Run every check locally before each merge.
   - Put "enable CI" at the top of the morning report, with the exact commands.

**Parallel work.** From S5 on, you may run Lane A (S6, S7) and Lane B (S8–S10) as subagents.

- Give each its own git worktree and branch.
- You review and merge their PRs.
- Two writers never touch the same files.

## 5. What's missing tonight and how to build around it

**No Intuit developer app or sandbox company.** This affects S0.5.2, S0.5.4 and the live parts of S7.

- Build the whole QuickBooks connector against fixtures shaped exactly like Intuit's documented API responses: CompanyInfo, Account, the GeneralLedger report and CDC.
- That includes Intuit OAuth 2.0 with the accounting scope, the first load, the change-feed and webhook handlers, the cleaned ledger and the tie-out checks.
- Mark the live tests blocked until `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET` are filled in.

**No Stripe Connect platform account.** This affects S0.5.1 (DEC-08) and S6.1. One-click Stripe needs a separate StratiqAI account with Connect turned on, because an account can't connect to itself.

- Build the read-only Connect OAuth flow behind a flag.
- Until the platform account exists, the connector reads the sandbox with `STRIPE_DATA_SANDBOX_KEY` through the same credentials interface. Switching to OAuth later then changes nothing else.

**No billing Stripe for StratiqAI.** This affects S4.3. For DEC-09, use "billing gets its own Stripe test account".

- Build Checkout, the customer portal and the billing webhooks against `stripe-mock` (Docker) and recorded fixtures.
- Use only `STRIPE_BILLING_*` variables.
- Never create billing objects in the practice sandbox. They would corrupt its MRR.

**Webhooks.** Test the handlers with fixture events signed locally. Don't use `stripe trigger`, and don't register webhook endpoints: both write to the sandbox.

**No `ANTHROPIC_API_KEY`, if it's empty.** This affects the live answers and evals in S11 and S12.

- Build the full pipeline behind a model interface.
- Run the tests and evals with a scripted stand-in model. The tools, the number checker and the memory store can all be fully tested without the key.
- Mark the live eval run blocked.

**Embeddings (DEC-11).** Decide in the S12 spike. Prefer an option that runs locally without a paid key, such as Supabase's built-in `gte-small` or a local model. Put it behind an interface so it can be swapped.

**Owner sign-offs.** These cover the answer key (S5.4), the website claims (W1), the legal pages (S14.4) and prices (DEC-16).

- Build everything.
- Mark each one "awaiting owner sign-off".
- Add the question to the morning report.

**No Resend, Sentry, PostHog or Vercel accounts.** Write adapters that do nothing while their keys are empty. Emails go to the local mail catcher.

**Supabase cloud auth settings.** These are: sign-ups off (invite-only), the site URL `http://localhost:3000`, and the redirect URLs.

- Set them in the local `supabase/config.toml`.
- Write the exact dashboard steps for me in the morning report.
- Test invites locally: the cloud project's built-in email only reaches team members.

## 6. Notes per sprint

**S0.1, the repo home.** Create:

- a README, and a Node `.gitignore` that covers `.env*.local`;
- the `docs/` skeleton from README §10, with the plan moved into `docs/plan/` and its links fixed;
- a copy of this message at `docs/plan/kickoff-prompt.md`;
- labels, milestones and a PR template;
- `CLAUDE.md`, which must cover:
  - the six sections and the ground rules;
  - never touching the old vendor's assets;
  - updating docs with every change;
  - no secrets;
  - the main session merges;
  - ignore `C:\Users\arnav\Downloads\CLAUDE.md`.

The Project board needs gh's `project` scope, so skip it and note that.

**S0.1.8, protecting `main`.**

- Require a PR and passing CI checks, with **no required approvals**. You merge your own PRs, so required approvals would lock you out.
- If GitHub refuses because protecting a private repo needs a paid plan, note it and continue.

**S0.2.** Write `docs/runbooks/access.md`: every service, who owns it, and where its secret lives (never the secret itself).

**S0.4.** Build the reference library from the inputs in §1.

**S0.5, the spikes.** Run every spike you can. The rest get a written plan and the `blocked` label.

- **S0.5.3:** answer it from Stripe's documentation on test clocks, and adopt "fixtures for history plus the sandbox for recent months".
- **S0.5.5:** keep the sandbox exactly as it is, and record what it holds by reading it.

**S1.**

- pnpm workspaces and Turborepo, with Next.js (App Router), TypeScript and Tailwind.
- Packages per the README layout, with import walls between them.
- Local Supabase with RLS checks, and the Inngest dev server.
- Two separate webhook routes: `/api/webhooks/billing` and `/api/webhooks/stripe-data`.
- `.env.example`, a `/health` page, and `pnpm dev` starting everything.
- GitHub Actions on Ubuntu: cache pnpm, cancel superseded runs, keep it fast.
- gitleaks in CI and before every commit.

**S2, design.** I have my own vision for the app. S2.1 (my vision session) and S2.6 (the first-look test) are mine, so mark them blocked. Build the rest provisionally:

- **Make it feel like home:**
  - a left sidebar and top search;
  - metric cards with one date range and a previous-period comparison;
  - the metric names founders know from QuickBooks and Stripe;
  - a click from any number to the rows behind it.
- Keep it far simpler than QuickBooks, with the forward-looking runway first.
- Put every visual choice in design tokens, so my vision can restyle it quickly.
- Nova v1 is reference only, so don't copy its look. Never use QuickBooks or Stripe branding.

**S5.** The practice company is our single test truth.

- It's QuickBooks-shaped and Stripe-shaped data for one fictional US SaaS company, covering at least 24 months and consistent across both.
- Build the answer key independently of the engine, as a separate script plus worked tables, both documented. That way the golden tests prove something.
- The owner's sign-off is pending.

**S6.** Read the sandbox:

- a 24-month first load;
- an append-only raw copy, then cleaned tables;
- a nightly sync plus "Refresh now", through Inngest;
- a comparison of our MRR with what Stripe shows, explaining any gap.

**S8–S10.**

- A pure TypeScript engine in `packages/engine`, with no I/O.
- Engine runs saved and never overwritten.
- Golden tests against the answer key.
- Scenarios, the assumptions store and the decisions history.

**S11–S12.**

- Answers come only from saved runs and memory.
- The number checker blocks any number that isn't in the run.
- Prompt-injection tests on text that comes from the data.
- Memory types: decisions, assumptions, plans, context, preferences and summaries.

**W1–W2.** Draft the message, the claims audit, the site map and the wireframes, all marked as awaiting my approval. Then build `apps/web` locally.

## 7. Rules you never break

1. **Decisions.** L1–L14 never change. For each open DEC:
   - take the plan's recommendation, unless your work proves it wrong;
   - record an ADR in `docs/decisions/` marked **"Provisional: decided autonomously 19–20 Nov; Arnav to confirm."**
2. **Engine rules (L13, L14):**
   - **MRR** comes from subscription invoice lines net of discounts. Recurring only, with annual plans divided by 12. Refunds and failed payments don't change it.
   - **Runway:** the headline is projected runway, the first month cash goes below zero. Current runway (cash ÷ the 6-month average Net Cash Burn) sits beside it.
   - **The projection** starts from the average of the last 3 complete months.
   - **Burn** has four names: Gross Burn, Cash Burn, Operating Net Burn and Net Cash Burn.
   - **The forecast** runs 24 months, month by month. Months 13–24 have lower confidence.
   - **Growth caps** are 20% for months 1–12 and 10% for months 13–24, in both directions.
   - **Scenarios:** Base, Best and Worst, from the 3-month, 6-month and full-history windows, plus a Custom scenario shown only on the chart.
   - **Engine runs:** every run is saved.
   - **Syncing:** the first load covers 24 months, then a nightly sync plus "Refresh now".
   - **Currency:** USD only; non-USD data is flagged.
   - **Short history:** runway still shows with under 6 months of history, with a warning.
   - **Duplicates:** look-alikes are checked within a 10-day window.
3. **Ground rules (README §3):**
   - Numbers come from a saved engine run. Screens and the AI never calculate.
   - Plain English first.
   - The two Stripes never mix. They have separate env vars (`STRIPE_BILLING_*` and `STRIPE_DATA_*`), code, webhook routes, tables and screens, enforced by import walls.
   - RLS on every table, with tests.
   - Connection tokens are encrypted.
   - Every change goes into an audit log.
4. **Never touch the earlier vendor's work:** the `stratiqai-app` repo and its local copy, their Supabase, Vercel or Auth0, and the proof-of-concept demo sites.
5. **The Stripe sandbox is read-only.** No customers, subscriptions, products, test clocks or webhook endpoints. Never use live keys or live mode.
6. **Nothing outward-facing:**
   - no deploys, domains or DNS changes;
   - no real emails or messages to anyone;
   - no purchases or plan upgrades on Supabase, GitHub or anywhere else.
7. **Secrets stay out of git.** If one ever lands in a commit:
   - remove it in a new commit, without rewriting history;
   - put "rotate key X" at the top of the morning report.
8. **Git safety.** Never force-push `main` or rewrite merged history. Never skip hooks. Never commit `node_modules` or build output.
9. **Quality bar:**
   - strict TypeScript;
   - every block tested: Vitest for units and golden numbers, Playwright for flows, SQL tests for RLS;
   - CI green before every merge;
   - `pnpm dev` runs everything, and `docs/runbooks/local-setup.md` stays accurate.
10. **Don't stop early.** Don't end your turn to report progress or to ask permission. Keep going until every remaining block is merged, or blocked by something only I or the owner can provide.
11. **Fix what breaks.** If something on the laptop fails (Docker, ports, disk space), fix it within the new project's own setup. If you can't, log it and carry on with the work that doesn't need it.

## 8. The morning report

When nothing is left that you can do, write `docs/sprints/MORNING-REPORT.md`, merge it, and make it your final message. It covers:

1. **Done:** each sprint and chunk merged, with PR links.
2. **How to see it:** the exact commands to run it locally, the test logins, what to click, and screenshots.
3. **Blocked:** each blocked block, what's missing, who provides it, and the exact steps to provide it.
4. **Provisional decisions** for me to confirm, with ADR links.
5. **Questions** for me, and for the owner call on Friday 20 Nov.
6. **Surprises, risks and plan changes.**
7. **Where the next session should start.**

## 9. Start now

Your first message covers:

1. What you read.
2. Your questions, each with the default you'll use.
3. The order you'll work in.

Then, in the same turn, start S0.1 and keep going.
