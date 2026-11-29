# PROGRESS · live tracker

**If you've lost your place:** read the plan's [`08`](../plan/08-how-we-work-sprint-by-sprint.md) (how we work) and [`10`](../plan/10-lessons-learned.md) (lessons learned), then [`09`](../plan/09-recommended-flow.md), the current sprint's page in [`../plan/sprints/`](../plan/sprints/README.md) and its briefing, then [`CLAUDE.md`](../../CLAUDE.md) and this file.

Rewritten from the truth on 19 Nov 2026 (stabilization ST1). The snapshot behind it is [`STATE-2026-11-19.md`](STATE-2026-11-19.md). Updated after every chunk. Times are IST.

## Now

- **The sprint-by-sprint walk (Arnav, 20 Nov 2026).** We walk the plan in number order, S0 → S1 → S2 → S3 …. A done sprint is briefed in simple terms, with its flaws and a fix for each; an unfinished one is explained before anything is built. Nothing is built until Arnav says **"go"**, and nothing moves on until he says **"Move to the next sprint"**. Each sprint's briefing, Arnav's words and the work done go at the end of the sprint's own page (`master-plan\sprints\`, copy: [`../plan/sprints/`](../plan/sprints/README.md)): one file per sprint since 21 Nov. A sprint opens with a short brief of its goal and what it delivers, before any question. Rules: [`08`](../plan/08-how-we-work-sprint-by-sprint.md); recommended order: [`09`](../plan/09-recommended-flow.md).
- **Done in the walk (20 Nov):**
  - **S0 · Home base:** the walk's setup (#387), the briefing (end of [S0's page](../plan/sprints/S00-home-base.md)), its fixes (#388) and the Project board (#389, [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2)). Arnav moved on ("Move to S1"); the blocked items wait on the owner call (questions at the end of S0's page).
  - **S1 · Skeleton that runs:** briefed (end of [S1's page](../plan/sprints/S01-skeleton-that-runs.md)), checked live, its four fixes merged (#390). **Closed 20 Nov** ("just close s1").
  - **S2 · The frontend, Nova-based:** started 20–21 Nov, explained at the end of [S2's page](../plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md). Housekeeping done (this PR): one file per sprint, the research pages in the plan copy, the old S2 issues marked "(old)" and closed.
  - **S2.1.1 decided (21 Nov):** Nova is the base as it is; three guides for every piece (the mapped skills with Hallmark, Nova, the 30-company study); the study's features go in, even as placeholders (S2.8 added). Words in [`../design/direction.md`](../design/direction.md).
  - **S2.2.1 and S2.2.6 built (this PR):** the Nova snapshot in `reference/nova/`, and the practice saved run in `packages/mock-run` with its contract ([`../engine/saved-run-contract.md`](../engine/saved-run-contract.md)) and the "screens never calculate" wall.
  - **The whole of S2 (Arnav's "go", 21 Nov):** chunk by chunk, each merged on green CI. His answers: Nova's pages plus Revenue and Spending in the menu; the blue orb as Nova's face; Paper first with Graphite one click away; Wake and Boot after the first sign-in and on the website; every website page redone in Nova; the admin pages in Nova's look, kept simple; old pieces archived; the founder test waits (he'll use his own skill), and he gets a manual test list.
  - **S2.2.2 built (this PR):** Nova's look in `@stratiq/ui/nova`, and Nova's gallery at `/design` (the earlier one at `/design/legacy`).
  - **S2.2.3–S2.2.5, S2.2.7, most of S2.6 and S2.8 built (this PR):** the blue orb and companion, Nova's shell, ten screens on the practice run, Ask Nova (demo answers), the study's pieces and the placeholders. Practice tour at `/design/app/command` (no sign-in, practice company only).
  - **Small portions from 21 Nov** (Arnav: "Yes, small portions"): P1 his review of the tour (closed: "go, P2"), P2 sign-in, admin and onboarding (this PR, with Nova's voice), P3 Wake and Boot, P4 the website, P5 the archive, P6 the checks and his manual test list.
- **Current (30 Nov):** S8 · Engine v1, chunk by chunk on Arnav's go. Chunk A (#421): the engine core. Chunk B (#423): runway and the 24-month forecast. Chunk C (#424): saved runs, in the cloud. Chunk D (#425): the tests that prove it (Northstar, the double-refund check, the back-test, the rule tests; rules `2026.11.29-1`). Chunk E (#426, merged 30 Nov, its migration in the cloud): our MRR against Stripe's with every cent of the gap explained, revenue against QuickBooks' with the over-10% gap saved (the alert is S13's), `docs/engine/differences.md`, the read API `@stratiq/db/engine-runs` with the drill-down one page at a time, reads scoped by company (pgTAP 0017), and changes during the day re-running the engine; all 2,164 answer-key rows match. S7 · Live QuickBooks done 29 Nov (#413–#420).
- **Next:** chunk F (the competitor-study facts, S8.8): Arnav, 30 Nov: "After this lets do chunk f". It starts with its briefing.
- **The frontend reset (Arnav, 20 Nov 2026):** Nova, his own YC demo frontend, is the base of the app ([ADR-0035](../decisions/ADR-0035-nova-is-the-base-of-the-app.md)). He directs every frontend piece, and nothing built so far is deleted until he decides ([ADR-0036](../decisions/ADR-0036-arnav-directs-the-frontend.md)). The AI CFO is called Nova; the screens switch in S2 ([ADR-0037](../decisions/ADR-0037-the-ai-cfo-is-called-nova.md)). S2 is rewritten as "The frontend, Nova-based, directed by Arnav".
- **Stabilization** ([plan](../plan/stabilization.md)) finished on 19 Nov (ST0–ST7; `main` tagged `stabilized`). Log: [`STABILIZATION.md`](STABILIZATION.md). Its working baselines are reviewed during the walk, in each sprint. The order Arnav set after it (S8 → S9 → S10 → S6 → S7 → S11) is kept for reference; the walk replaces it.

## Stabilization

| Sprint | What                                                      | Status      | PRs                    |
| ------ | --------------------------------------------------------- | ----------- | ---------------------- |
| ST0    | Freeze and safety net                                     | Done 19 Nov | #369                   |
| ST1    | S0 and S1 cleanup                                         | Done 19 Nov | #370, #371, #372       |
| ST2    | S2: Arnav's design decisions back                         | Done 19 Nov | #373                   |
| ST3    | S3: security fixes, cloud in sync, S3.3 and S3.4 finished | Done 19 Nov | #374, #367, #375, #376 |
| ST4    | S5: Arnav's data decisions                                | Done 19 Nov | #377                   |
| ST5    | S6, S7, S8, S11: fix the early work, park it off `main`   | Done 19 Nov | #378–#380, this PR     |
| ST6    | W1, W2: Arnav's website approvals                         | Done 19 Nov | this PR                |
| ST7    | Close-out                                                 | Done 19 Nov | this PR                |

## Master plan, sprint by sprint (the real state)

| Sprint                              | State                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S0** Home base                    | Done, with blocked items                                        | Log: [S0.md](S0.md). PRs #2, #23, #73, #93, #97, #98, #99. Blocked items below. Being briefed in the walk (20 Nov): `master-plan\briefings\S0.md`. The walk's setup was S0.6 work (20 Nov)                                                                                                                                                                                                                                                               |
| **S1** Skeleton that runs           | Done                                                            | Log: [S1.md](S1.md). PRs #100–#105. The lane chunks S1.7–S1.10 (#114, #243, #301, #356) were retired in ST1                                                                                                                                                                                                                                                                                                                                              |
| **S2** The frontend, Nova-based     | In progress; S2.2.1, S2.2.2, S2.2.6 built                       | Arnav's frontend reset (ADR-0035, 0036, 0037): Nova is ported into `apps/app`, and Arnav directs every piece. Everything built so far stays until he decides: the website, the `packages/ui` look and `/design`, the screen specs, the admin screens, the prototype on `parked/s2-6-prototype`. Earlier S2 work merged: #297–#299, #361, #362. The name switches to "Nova" here. State before the reset: [`../design/README.md`](../design/README.md)    |
| **S3** Accounts, invites, admin     | S3.1–S3.5 done (S3.5: #400); S3.6 built (23 Nov, PR open)       | Merged: S3.1 (#308), S3.2 (#364), S3.3 (#367), S3.4 (#375), ST3 security fixes (#374). Arnav accepted ADR-0060 and chose one company per login; ADR-0100 (billing_ tables). Next in plan order: S3.5 emails (S3.5.2 also unlocks the cloud email templates) and S3.6 tests and docs                                                                                                                                                                      |
| **S4** Onboarding and billing       | Not started                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **S5** One shape for data           | S5.2 tables, dictionary and loader built 26 Nov (PR open)       | Merged: S5.1 (#357), S5.3 (#366), S5.4 (#359). Arnav decided every data question on 19 Nov (ADR-0041 to 0059 accepted; two changes: uncollectible invoices count in MRR, and Best/Worst say when a rate comes from full history). S5.2 tables, the dictionary (S5.2.8) and `pnpm fixtures:load` (S5.5.1) built 26 Nov. S5.5.2 Northstar moved to S8 (Arnav). The answer key awaits the owner's sign-off (#207)                                           |
| **S6** Live Stripe                  | Done 27 Nov (one-click waits for the owner)                     | Built on the practice sandbox's read-only key; one-click connect waits for the owner's platform account. Built on the sandbox key in chunks A–F (#405–#409, chunk F this PR); MRR inputs match Stripe's. Left open: one-click connect (owner's platform account), the onboarding step (S4), the "books read" email, the failed-sync item (S13); see S6's page. Order A–F on S6's page                                                                    |
| **S7** Live QuickBooks              | Done 29 Nov (on the sandbox keys)                               | Built on the Intuit sandbox keys (Arnav, 27 Nov); Sandbox Co connected by sign-in and read live. Chunks A–G (#413–#419, chunk G this PR). The owner's export reproduced (`docs/data/qb-export-check.md`); tie-out 158 checks, 0 gaps; payouts matched 26 of 26 on the practice books. Left open: production keys and Intuit's review (owner, S7.6.3), the webhook verifier token, faster raw saves, a live edit and delete in the sandbox; see S7's page |
| **S8** Engine v1                    | In progress (30 Nov): chunk F                                   | Arnav's go, 29 Nov, chunk by chunk. A (#421) the core; B (#423) runway and the forecast; C (#424) saved runs, in the cloud; D (#425) Northstar, the double-refund check, the back-test, the rule tests (rules `2026.11.29-1`); E (#426) matching Stripe and QuickBooks, `differences.md`, the read API and the drill-down, reads scoped by company; its `engine_reads` migration in the cloud. Order A–F on S8's page                                    |
| **S9** Dashboard                    | Not started                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **S10** Scenarios and memory        | Not started                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **S11** AI CFO                      | Parked, fixed                                                   | S11.1–S11.3 on `parked/s11-ai-cfo` (draft #380), stacked on the engine core; merges after S8. Arnav accepted ADR-0090 and 0091                                                                                                                                                                                                                                                                                                                           |
| **S12** Memory that compounds       | Not started                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **S13** Watch and the morning email | Wave 1 (30 Nov): planned; chunk A, the check catalogue, PR open | Planned chunk by chunk (A–H) on its page, every block placed. Chunk A: [`../engine/checks.md`](../engine/checks.md), every Action required rule. Arnav: a possible double refund is Medium; customer concentration is the top 3 over half of MRR; out of cash now is High. Next: chunk B, the email template, when a code slot is free; the rest in Waves 2–5. A real sending domain and the team inbox (S3) before an email reaches a founder           |
| **S14–S16**                         | Not started                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **W1** Website story                | Working baseline (Arnav, ST6)                                   | #296. Arnav approved the W1 pages as a baseline and accepted ADR-0018. Since 20 Nov, W1 and W2 reopen inside S2.4, directed by Arnav (ADR-0036). Open: the owner's claims review (#108) and domains (#113). cfo.ai ideas saved in [`../website/reference-cfo-ai.md`](../website/reference-cfo-ai.md)                                                                                                                                                     |
| **W2** Build the site               | Built locally                                                   | #363. ST6: prices hidden until DEC-16; colours from the shared tokens only; the app's MetricCard; W2.2.3 end to end green (#127). Open: legal pages with the owner (#124)                                                                                                                                                                                                                                                                                |
| **W3** Launch                       | Not started                                                     | Checklist prepared (#295)                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Branches that aren't `main`

| Branch                  | What                                                       | Its future                                   |
| ----------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| `parked/s2-6-prototype` | S2.6 prototype (debug test removed, not reviewed)          | Merged in S2.6, after Arnav's vision session |
| `parked/s11-ai-cfo`     | S11.1–S11.3, fixed in ST5, on the engine core (draft #380) | Merged at the start of S11, after S8         |

`parked/s8-engine-core` (draft #379) and `parked/s6-s7-connectors` (draft #378) were closed and deleted on 30 Nov 2026 (Arnav: "Close both and delete them"); their code is on `main`. The `rescue/*` branches are gone: the engine core is on `main` and the checker on `parked/s11-ai-cfo`; the Stripe mappers sketch was deleted (ST5.A.8).

## Blocked

Each issue below carries `needs-arnav` or `needs-owner`, plus a comment saying who unblocks it (ST1.D).

| Block                          | What is missing                                          | Who unblocks it    |
| ------------------------------ | -------------------------------------------------------- | ------------------ |
| S0.2.2, S0.5.1 (live half)     | Separate Stripe platform account with Connect on         | Arnav or the owner |
| S0.2.3                         | StratiqAI billing Stripe test account                    | Arnav or the owner |
| S0.2.4, S0.2.5, S0.5.2, S0.5.4 | Intuit developer app, sandbox company, production review | Owner              |
| S0.3.3                         | Owner call (Fri 20 Nov)                                  | Arnav              |

## Decisions

The ADR index is [`../decisions/README.md`](../decisions/README.md).

- Arnav accepted the 12 S0 tooling ADRs on 19 Nov (ST1): 0016, 0017, 0019, 0020, 0021, 0022, 0023, 0024, 0026, 0027, 0028, 0032.
- By the end of stabilization Arnav had also accepted ADR-0018, 0041–0059, 0060, 0070–0073, 0090, 0091 and 0100, and closed ADR-0034. Every decision: [`STABILIZATION.md`](STABILIZATION.md).
- **The frontend reset, 20 Nov 2026:** Arnav's L15–L17 are recorded as ADR-0035 (Nova is the base of the app; replaces ADR-0013), ADR-0036 (Arnav directs the frontend, nothing is deleted) and ADR-0037 (the AI CFO is called Nova; the screens switch in S2). ADR-0029 now covers only Nova's persona, mascot and voice.
- Still open: 0025 (S12 spike), 0029 (Nova's persona, mascot and voice), 0030 (prices, the owner), 0031 and 0033 (the owner), 0040 (principles, a draft).

## Issues and milestones

- Issues are created when their sprint starts. Milestones S9, S10 and S13–S16 having no issues yet is correct. The script (`node scripts/gh/create-sprint-issues.mjs S<n>`) reads the sprint's page in `docs/plan/sprints/` since 20 Nov, and puts new issues on the board.
- **The Project board** ([StratiqAI V1](https://github.com/users/ARNAV2684/projects/2), since 20 Nov): every open issue, S0's in "This sprint", the rest in "Backlog". When a sprint starts in the walk, its issues move to "This sprint".
- **For S2:** 18 of its 55 block IDs had been used by the 29 old S2 issues (#66–#96). On 21 Nov Arnav said "if it is a conflict then mark them all and close them": all 29 are titled "(old) …" and closed, so the script creates fresh S2 issues.
- S11 and S12 issues were created early by the overnight run; they stay.
- ST5: 37 S6, S7, S8 and S11 issues with code on a parked branch are labelled `parked`, each with a comment naming its branch. The 7 closed ahead of plan (#248, #304–#307, #311, #330) are reopened.

## Cloud database

- Supabase project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`).
- Arnav turned sign-ups off and set the site URL on 19 Nov (ST0.7).
- Since ST3 (19 Nov), the cloud has all 13 migrations, with the same version numbers as the repo. The database security advisors are clean.
- Arnav finished the dashboard auth settings on 19 Nov: redirect URLs, password rules and the 24-hour link expiry. The advisor warns the expiry is long; that's deliberate (ADR-0060).
- **S3.5.2, waiting on Arnav's dashboard steps:** custom SMTP through Resend and the two generated templates ([`../runbooks/emails.md`](../runbooks/emails.md#the-cloud-project-auth-emails-through-resend-s352)).
- Log: [`../runbooks/supabase.md`](../runbooks/supabase.md).

## Known doc gaps

Links to pages not written yet:

- `docs/ai/` lives on `parked/s11-ai-cfo` (`checker.md` written in ST5; `safety.md` is S11); ADR-0070 and ADR-0090 link to pages on the parked branches
- `docs/design/first-look-test.md` (S2.6)
- one malformed link in `docs/website/build-notes.md`

## Working notes

- **Database (Arnav, 19 Nov, after ST7):** local means local code. The app on this machine uses the cloud project StratiqAI; the local Supabase stack in Docker was stopped and is used only by CI. Database tests run in CI only. The cloud has Practice Co; Arnav makes his own logins ([local-logins](../runbooks/local-logins.md)). Needs `SUPABASE_CLOUD_PUBLISHABLE_KEY` and `SUPABASE_CLOUD_SECRET_KEY` in `..\.secrets\local.env`.

- Secrets set in `..\.secrets\local.env` (checked 20 Nov, names only): `STRIPE_DATA_SANDBOX_KEY`, `SUPABASE_CLOUD_PUBLISHABLE_KEY`, `SUPABASE_CLOUD_SECRET_KEY`. Empty: Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues per sprint: `node scripts/gh/create-sprint-issues.mjs S<n>`.
- Refresh the plan copy after Arnav changes his master plan: `pnpm docs:mirror-plan`. It copies `sprints/`, `archive/` and, since 21 Nov, the written pages of `research/` (never the screenshots).
- Next.js here is version 16 (middleware is called "proxy"). When unsure, read `apps/app/node_modules/next/dist/docs/`.
