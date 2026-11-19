# PROGRESS · live tracker

**If you've lost your place:** read [`CLAUDE.md`](../../CLAUDE.md), then this file, then the current sprint in [`../plan/`](../plan/README.md).

Rewritten from the truth on 19 Nov 2026 (stabilization ST1). The snapshot behind it is [`STATE-2026-11-19.md`](STATE-2026-11-19.md). Updated after every chunk. Times are IST.

## Now

- **Stabilization** ([plan](../plan/stabilization.md)) runs before the master plan resumes. One sprint at a time; Arnav approves each one.
- **Current:** stabilization is finished (ST0–ST7; `main` tagged `stabilized`). Log: [`STABILIZATION.md`](STABILIZATION.md).
- **Next:** Arnav's review of everything taken as a baseline ([the list](STABILIZATION.md#arnavs-review-list-st76)), then the master plan resumes: S3.5 and S3.6, S4, S5.2, S8, the S2 vision session, S9, S10, S6, S7, S11 (recommended order; Arnav confirms it at the review).
- **Since ST6 (Arnav, 19 Nov):** stabilization takes the recommended option on each decision as a working baseline. Arnav reviews all of it, and decides tone, look, UI and backend needs, when the master plan resumes.
- **After stabilization (Arnav, 19 Nov):** S8 → S9 → S10 → S6 → S7 → S11, then S12 onward.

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

| Sprint                           | State                                    | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S0** Home base                 | Done, with blocked items                 | Log: [S0.md](S0.md). PRs #2, #23, #73, #93, #97, #98, #99. Blocked items below                                                                                                                                                                                                                                                                                                                                                          |
| **S1** Skeleton that runs        | Done                                     | Log: [S1.md](S1.md). PRs #100–#105. The lane chunks S1.7–S1.10 (#114, #243, #301, #356) were retired in ST1                                                                                                                                                                                                                                                                                                                             |
| **S2** Feels like home, designed | Open, waiting for Arnav's vision session | Merged: #297–#299, #361, #362. Arnav (19 Nov): vision session later, before S9; principles and sidebar rooms kept as drafts; "AI CFO" a placeholder (ADR-0029 open). Screen specs are drafts, not frozen. #67–#70 and #86–#92 reopened. Prototype on `parked/s2-6-prototype`. The Stripe walkthrough needs screenshots; the QuickBooks one needs the Intuit sandbox. State of every block: [`../design/README.md`](../design/README.md) |
| **S3** Accounts, invites, admin  | S3.1–S3.4 done; S3.5, S3.6 not started   | Merged: S3.1 (#308), S3.2 (#364), S3.3 (#367), S3.4 (#375), ST3 security fixes (#374). Arnav accepted ADR-0060 and chose one company per login; ADR-0100 (billing_ tables). Next in plan order: S3.5 emails (S3.5.2 also unlocks the cloud email templates) and S3.6 tests and docs                                                                                                                                                     |
| **S4** Onboarding and billing    | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S5** One shape for data        | Decisions done; S5.2 not built           | Merged: S5.1 (#357), S5.3 (#366), S5.4 (#359). Arnav decided every data question on 19 Nov (ADR-0041 to 0059 accepted; two changes: uncollectible invoices count in MRR, and Best/Worst say when a rate comes from full history). **S5.2 canonical tables not built.** S5.5 not started. The answer key awaits the owner's sign-off (#207)                                                                                              |
| **S6** Live Stripe               | Parked, fixed                            | Fixed in ST5 and parked on `parked/s6-s7-connectors` (draft #378); its issues are labelled `parked`. Comes after S10 in Arnav's order                                                                                                                                                                                                                                                                                                   |
| **S7** Live QuickBooks           | Parked, fixed                            | Same branch as S6 (#378). The Intuit CloudEvents format needs checking on a real sandbox delivery                                                                                                                                                                                                                                                                                                                                       |
| **S8** Engine v1                 | Parked, fixed; next in the plan          | Engine core on `parked/s8-engine-core` (draft #379): matches the answer key on every overlapping row. Runway, forecast, scenarios and saved runs are S8 work. The metric-map guard (S5.3) is on `main`                                                                                                                                                                                                                                  |
| **S9** Dashboard                 | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S10** Scenarios and memory     | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S11** AI CFO                   | Parked, fixed                            | S11.1–S11.3 on `parked/s11-ai-cfo` (draft #380), stacked on the engine core; merges after S8. Arnav accepted ADR-0090 and 0091                                                                                                                                                                                                                                                                                                          |
| **S12–S16**                      | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **W1** Website story             | Working baseline (Arnav, ST6)            | #296. Arnav approved the W1 pages as a baseline and accepted ADR-0018; he reviews the site again when the master plan resumes. Open: the owner's claims review (#108) and domains (#113). cfo.ai ideas saved in [`../website/reference-cfo-ai.md`](../website/reference-cfo-ai.md)                                                                                                                                                      |
| **W2** Build the site            | Built locally                            | #363. ST6: prices hidden until DEC-16; colours from the shared tokens only; the app's MetricCard; W2.2.3 end to end green (#127). Open: legal pages with the owner (#124)                                                                                                                                                                                                                                                               |
| **W3** Launch                    | Not started                              | Checklist prepared (#295)                                                                                                                                                                                                                                                                                                                                                                                                               |

## Branches that aren't `main`

| Branch                    | What                                                       | Its future                                   |
| ------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| `parked/s2-6-prototype`   | S2.6 prototype (debug test removed, not reviewed)          | Merged in S2.6, after Arnav's vision session |
| `parked/s8-engine-core`   | S8 engine core, fixed in ST5 (draft #379)                  | Merged at the start of S8                    |
| `parked/s6-s7-connectors` | S6/S7 connector library, fixed in ST5 (draft #378)         | Merged at the start of S6                    |
| `parked/s11-ai-cfo`       | S11.1–S11.3, fixed in ST5, on the engine core (draft #380) | Merged at the start of S11, after S8         |

The `rescue/*` branches are gone: the engine core and checker live on the parked branches; the Stripe mappers sketch was deleted (ST5.A.8).

## Blocked

Each issue below carries `needs-arnav` or `needs-owner`, plus a comment saying who unblocks it (ST1.D).

| Block                          | What is missing                                          | Who unblocks it                                   |
| ------------------------------ | -------------------------------------------------------- | ------------------------------------------------- |
| S0.1.6 (Project board only)    | The `gh` login lacks the `project` scope                 | Arnav: `gh auth refresh -h github.com -s project` |
| S0.2.2, S0.5.1 (live half)     | Separate Stripe platform account with Connect on         | Arnav or the owner                                |
| S0.2.3                         | StratiqAI billing Stripe test account                    | Arnav or the owner                                |
| S0.2.4, S0.2.5, S0.5.2, S0.5.4 | Intuit developer app, sandbox company, production review | Owner                                             |
| S0.3.3                         | Owner call (Fri 20 Nov)                                  | Arnav                                             |

## Decisions

The ADR index is [`../decisions/README.md`](../decisions/README.md).

- Arnav accepted the 12 S0 tooling ADRs on 19 Nov (ST1): 0016, 0017, 0019, 0020, 0021, 0022, 0023, 0024, 0026, 0027, 0028, 0032.
- By the end of stabilization Arnav had also accepted ADR-0018, 0041–0059, 0060, 0070–0073, 0090, 0091 and 0100, and closed ADR-0034. Still open: 0025 (S12 spike), 0029 (the AI CFO's name), 0030 (prices, the owner), 0031 and 0033 (the owner), 0040 (principles, a draft). Every decision: [`STABILIZATION.md`](STABILIZATION.md).

## Issues and milestones

- Issues are created when their sprint starts. Milestones S9, S10 and S13–S16 having no issues yet is correct.
- S11 and S12 issues were created early by the overnight run; they stay.
- ST5: 37 S6, S7, S8 and S11 issues with code on a parked branch are labelled `parked`, each with a comment naming its branch. The 7 closed ahead of plan (#248, #304–#307, #311, #330) are reopened.

## Cloud database

- Supabase project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`).
- Arnav turned sign-ups off and set the site URL on 19 Nov (ST0.7).
- Since ST3 (19 Nov), the cloud has all 13 migrations, with the same version numbers as the repo. The database security advisors are clean.
- Arnav finished the dashboard auth settings on 19 Nov: redirect URLs, password rules and the 24-hour link expiry. The advisor warns the expiry is long; that's deliberate (ADR-0060).
- **Blocked:** the cloud email templates need Resend connected as custom SMTP (S3.5.2).
- Log: [`../runbooks/supabase.md`](../runbooks/supabase.md).

## Known doc gaps

Links to pages not written yet:

- `docs/ai/` lives on `parked/s11-ai-cfo` (`checker.md` written in ST5; `safety.md` is S11); ADR-0070 and ADR-0090 link to pages on the parked branches
- `docs/design/first-look-test.md` (S2.6)
- `docs/security/roles.md` (S3.6)
- one malformed link in `docs/website/build-notes.md`

## Working notes

- **Database (Arnav, 19 Nov, after ST7):** local means local code. The app on this machine uses the cloud project StratiqAI; the local Supabase stack in Docker was stopped and is used only by CI. Database tests run in CI only. The cloud has Practice Co; Arnav makes his own logins ([local-logins](../runbooks/local-logins.md)). Needs `SUPABASE_CLOUD_PUBLISHABLE_KEY` and `SUPABASE_CLOUD_SECRET_KEY` in `..\.secrets\local.env`.

- Secrets present in `..\.secrets\local.env`: `STRIPE_DATA_SANDBOX_KEY` only. Empty: Supabase cloud secret, Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues per sprint: `node scripts/gh/create-sprint-issues.mjs S<n>`.
- Refresh the plan copy after Arnav changes his master plan: `pnpm docs:mirror-plan`.
- Next.js here is version 16 (middleware is called "proxy"). When unsure, read `apps/app/node_modules/next/dist/docs/`.
