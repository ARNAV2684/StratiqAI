# PROGRESS · live tracker

**If you've lost your place:** read [`CLAUDE.md`](../../CLAUDE.md), then this file, then the current sprint in [`../plan/`](../plan/README.md).

Rewritten from the truth on 19 Nov 2026 (stabilization ST1). The snapshot behind it is [`STATE-2026-11-19.md`](STATE-2026-11-19.md). Updated after every chunk. Times are IST.

## Now

- **Stabilization** ([plan](../plan/stabilization.md)) runs before the master plan resumes. One sprint at a time; Arnav approves each one.
- **Current:** ST4 is finished. Waiting for Arnav's approval to start ST5.
- **Next:** ST5 · S6, S7, S8, S11: fix the early work, then park it off `main`.

## Stabilization

| Sprint | What                                                      | Status      | PRs                    |
| ------ | --------------------------------------------------------- | ----------- | ---------------------- |
| ST0    | Freeze and safety net                                     | Done 19 Nov | #369                   |
| ST1    | S0 and S1 cleanup                                         | Done 19 Nov | #370, #371, #372       |
| ST2    | S2: Arnav's design decisions back                         | Done 19 Nov | #373                   |
| ST3    | S3: security fixes, cloud in sync, S3.3 and S3.4 finished | Done 19 Nov | #374, #367, #375, #376 |
| ST4    | S5: Arnav's data decisions                                | Done 19 Nov | #377                   |
| ST5    | S6, S7, S8, S11: fix the early work, park it off `main`   | Waiting     | —                      |
| ST6    | W1, W2: Arnav's website approvals                         | Waiting     | —                      |
| ST7    | Close-out                                                 | Waiting     | —                      |

## Master plan, sprint by sprint (the real state)

| Sprint                           | State                                    | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S0** Home base                 | Done, with blocked items                 | Log: [S0.md](S0.md). PRs #2, #23, #73, #93, #97, #98, #99. Blocked items below                                                                                                                                                                                                                                                                                                                                                          |
| **S1** Skeleton that runs        | Done                                     | Log: [S1.md](S1.md). PRs #100–#105. The lane chunks S1.7–S1.10 (#114, #243, #301, #356) were retired in ST1                                                                                                                                                                                                                                                                                                                             |
| **S2** Feels like home, designed | Open, waiting for Arnav's vision session | Merged: #297–#299, #361, #362. Arnav (19 Nov): vision session later, before S9; principles and sidebar rooms kept as drafts; "AI CFO" a placeholder (ADR-0029 open). Screen specs are drafts, not frozen. #67–#70 and #86–#92 reopened. Prototype on `parked/s2-6-prototype`. The Stripe walkthrough needs screenshots; the QuickBooks one needs the Intuit sandbox. State of every block: [`../design/README.md`](../design/README.md) |
| **S3** Accounts, invites, admin  | S3.1–S3.4 done; S3.5, S3.6 not started   | Merged: S3.1 (#308), S3.2 (#364), S3.3 (#367), S3.4 (#375), ST3 security fixes (#374). Arnav accepted ADR-0060 and chose one company per login; ADR-0100 (billing_ tables). Next in plan order: S3.5 emails (S3.5.2 also unlocks the cloud email templates) and S3.6 tests and docs                                                                                                                                                     |
| **S4** Onboarding and billing    | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S5** One shape for data        | Decisions done; S5.2 not built           | Merged: S5.1 (#357), S5.3 (#366), S5.4 (#359). Arnav decided every data question on 19 Nov (ADR-0041 to 0059 accepted; two changes: uncollectible invoices count in MRR, and Best/Worst say when a rate comes from full history). **S5.2 canonical tables not built.** S5.5 not started. The answer key awaits the owner's sign-off (#207)                                                                                              |
| **S6** Live Stripe               | Ahead of plan, unwired                   | Library code on `main` (#300, #355); parked off `main` in ST5                                                                                                                                                                                                                                                                                                                                                                           |
| **S7** Live QuickBooks           | Ahead of plan, unwired                   | Library code on `main` (#360, #368); parked off `main` in ST5                                                                                                                                                                                                                                                                                                                                                                           |
| **S8** Engine v1                 | Ahead of plan, unmerged                  | Engine core on `rescue/s8-engine-core`; runway, forecast, scenarios, saved runs not built                                                                                                                                                                                                                                                                                                                                               |
| **S9** Dashboard                 | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S10** Scenarios and memory     | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **S11** AI CFO                   | Ahead of plan                            | S11.1 and S11.2 on `main` (#358, #365); S11.3 on `rescue/s11-3-checker`; parked off `main` in ST5                                                                                                                                                                                                                                                                                                                                       |
| **S12–S16**                      | Not started                              |                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **W1** Website story             | Drafted; Arnav's approvals reopen in ST6 | #296                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **W2** Build the site            | Built locally                            | #363. Unapproved prices shown; fixes in ST6                                                                                                                                                                                                                                                                                                                                                                                             |
| **W3** Launch                    | Not started                              | Checklist prepared (#295)                                                                                                                                                                                                                                                                                                                                                                                                               |

## Branches that aren't `main`

| Branch                       | What                                              | Its future                                   |
| ---------------------------- | ------------------------------------------------- | -------------------------------------------- |
| `parked/s2-6-prototype`      | S2.6 prototype (debug test removed, not reviewed) | Merged in S2.6, after Arnav's vision session |
| `rescue/s8-engine-core`      | S8 engine core, saved as found                    | Fixed and parked in ST5                      |
| `rescue/s11-3-checker`       | S11.3 checker, saved as found                     | Fixed and parked in ST5                      |
| `rescue/s6-4-stripe-mappers` | 50 lines of S6.4, saved as found                  | Deleted in ST5                               |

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
- The other ADRs the overnight run decided are still "Provisional". Each is asked again in the stabilization sprint it belongs to.

## Issues and milestones

- Issues are created when their sprint starts. Milestones S9, S10 and S13–S16 having no issues yet is correct.
- S11 and S12 issues were created early by the overnight run; they stay, and are labelled in ST5.

## Cloud database

- Supabase project `StratiqAI` (`ozwccwjbsytxbxsdtzmx`).
- Arnav turned sign-ups off and set the site URL on 19 Nov (ST0.7).
- Since ST3 (19 Nov), the cloud has all 13 migrations, with the same version numbers as the repo. The database security advisors are clean.
- Arnav finished the dashboard auth settings on 19 Nov: redirect URLs, password rules and the 24-hour link expiry. The advisor warns the expiry is long; that's deliberate (ADR-0060).
- **Blocked:** the cloud email templates need Resend connected as custom SMTP (S3.5.2).
- Log: [`../runbooks/supabase.md`](../runbooks/supabase.md).

## Known doc gaps

Links to pages not written yet:

- `docs/ai/checker.md` and `docs/ai/safety.md` (S11)
- `docs/design/first-look-test.md` (S2.6)
- `docs/security/roles.md` (S3.6)
- one malformed link in `docs/website/build-notes.md`

## Working notes

- Secrets present in `..\.secrets\local.env`: `STRIPE_DATA_SANDBOX_KEY` only. Empty: Supabase cloud secret, Anthropic, Intuit, Stripe Connect, Stripe billing.
- Issues per sprint: `node scripts/gh/create-sprint-issues.mjs S<n>`.
- Refresh the plan copy after Arnav changes his master plan: `pnpm docs:mirror-plan`.
- Next.js here is version 16 (middleware is called "proxy"). When unsure, read `apps/app/node_modules/next/dist/docs/`.
