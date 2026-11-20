# Stabilization log (ST0–ST7, 19 Nov 2026)

Back to [PROGRESS](PROGRESS.md) · the plan: [`../plan/stabilization.md`](../plan/stabilization.md) · the state it started from: [`STATE-2026-11-19.md`](STATE-2026-11-19.md).

## Why it happened

On 19 Nov an unsupervised overnight run built in parallel lanes, out of plan order, and decided things that were Arnav's. Arnav chose to fix this repo rather than start again. The master plan paused while eight stabilization sprints put things right, one at a time, each started on his approval. `main` was tagged `pre-stabilization` before any change and is tagged `stabilized` at the end.

## What changed, sprint by sprint

| Sprint                        | What it did                                                                                                                                                                                                                                                              | PRs                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| **ST0** Freeze and safety net | Tagged `pre-stabilization`; saved the six unmerged worktrees as `rescue/*` branches; made `docs/plan/` a copy of Arnav's master plan; wrote the state snapshot                                                                                                           | #369                            |
| **ST1** S0 and S1 cleanup     | One-sprint-at-a-time rules (`CLAUDE.md`, `docs/process/`); lane machinery removed; a truthful PROGRESS; typecheck fixed for stale builds; CI actions and gitleaks pinned; no every-minute job; health details on localhost only; blocked S0 issues say who unblocks them | #370, #371, #372                |
| **ST2** S2 design             | Arnav's design answers recorded; 12 screen specs un-frozen; S2 issues reopened; the prototype parked                                                                                                                                                                     | #373                            |
| **ST3** S3 accounts           | Security fixes (memberships, invites set by the database, one company per login, audit headers); S3.3 lead capture and S3.4 admin console finished and hardened; the cloud database brought in line with every migration                                                 | #367, #374, #375, #376          |
| **ST4** S5 data               | Arnav decided all 20 data-meaning questions; the answer key regenerated (unchanged); S5.2's missing tables written down                                                                                                                                                  | #377                            |
| **ST5** S6, S7, S8, S11       | The early connector, engine and AI CFO code fixed and moved to `parked/*` branches; both Stripe signature checks accept a rolled secret; 37 issues labelled `parked`, 7 reopened                                                                                         | #378, #379, #380 (drafts), #381 |
| **ST6** W1, W2 website        | The W1 pages approved as a working baseline; prices hidden; colours from the shared tokens; the app's `MetricCard`; the early-access path tested end to end                                                                                                              | #382                            |
| **ST7** Close-out             | Every check run from a clean clone (one fragile database test fixed); this log; the review list; the owner list; tag `stabilized`                                                                                                                                        | this PR                         |

## Every decision Arnav made

| When  | Decision                                                                                                                                                                                                                                                                                      |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start | Fix this repo, not a new one. Early code is fixed now, moved off `main`, and merged by its own sprint without re-fixing. Claude merges each chunk on green CI. The `master-plan\` folder is the source of truth; `docs/plan/` is a copy.                                                      |
| ST1   | Accepted the 12 S0 tooling ADRs (0016, 0017, 0019–0024, 0026–0028, 0032). The plan's extras moved, rewritten or archived.                                                                                                                                                                     |
| ST2   | Vision session later (before S9). Principles and sidebar rooms kept as drafts (ADR-0040). "AI CFO" is a placeholder; he names it later (ADR-0029 open).                                                                                                                                       |
| ST3   | Accepted ADR-0060 (auth settings) and ADR-0100. Invites are silent; one company per login. Billing tables use a `billing_` prefix. Local migrations renamed to match the cloud. He turned cloud sign-ups off and set the site URL, redirect URLs, password rules and the 24-hour link expiry. |
| ST4   | All 20 data questions (ADR-0041 to 0059; ADR-0034 closed). Uncollectible invoices count in MRR while the subscription is active. Best and Worst say in plain English when a rate comes from full history.                                                                                     |
| ST5   | Order after stabilization: S8, S9, S10, S6, S7, S11. Accepted the connector ADRs (0070–0073; the Stripe API version pinned, the client stays test-only until an S16 launch block) and the AI ADRs (0090, 0091) aligned with the engine.                                                       |
| ST6   | Take the recommended option on each stabilization decision as a **working baseline**; he reviews everything when the master plan resumes. Website pages approved as the baseline; ADR-0018 (site in code) accepted; prices hidden until the owner agrees them.                                |

Still open: ADR-0029 (the AI CFO's name, Arnav), ADR-0025 (S12 spike), ADR-0030 (prices, the owner), ADR-0031 (domains, the owner), ADR-0033 (cloud ownership, the owner), ADR-0040 (principles, a draft).

## Arnav's review list (ST7.6)

Everything below was taken as a baseline during stabilization, or built by the overnight run and only checked, not designed with Arnav. He looks at all of it once, before the master plan resumes, and decides tone, voice, look and backend needs then.

| What                                                                        | Where to look                                                                                                           | Taken in                |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| The website: message, claims, tone, pages, redirects, wireframes, look, SEO | `localhost:3001` (`pnpm dev`); [`../website/`](../website/README.md)                                                    | ST6                     |
| The hero card relabelled "When your cash runs out · Jan 2028"               | Home page                                                                                                               | ST6                     |
| Prices hidden; plans shown                                                  | `/pricing`; `apps/web/src/lib/plans.ts` (`showPrices`)                                                                  | ST6                     |
| Ideas from cfo.ai (a flow picture: sources → numbers → the morning email)   | [`../website/reference-cfo-ai.md`](../website/reference-cfo-ai.md)                                                      | ST6                     |
| Design tokens (warm paper, ink, petrol accent) and the component set        | `localhost:3000/design`; `packages/ui/src/tokens.css`                                                                   | S2, kept as provisional |
| Principles and sidebar rooms (drafts)                                       | [`../design/principles.md`](../design/principles.md), [`../design/ia.md`](../design/archive/2026-11-21/ia.md), ADR-0040 | ST2                     |
| The 12 screen specs (drafts, not frozen)                                    | [`../design/screens/`](../design/README.md)                                                                             | ST2                     |
| The clickable prototype                                                     | branch `parked/s2-6-prototype`                                                                                          | ST2                     |
| The admin console (leads, clients, invites)                                 | `localhost:3000/admin` (local logins: [`../runbooks/local-logins.md`](../runbooks/local-logins.md))                     | ST3                     |
| The name "AI CFO" (a placeholder in one place: `packages/ui/src/brand.ts`)  | ADR-0029                                                                                                                | ST2                     |

## Where the master plan resumes

The recommended order (a baseline; Arnav confirms it at his review):

1. **Arnav's review** of the list above.
2. **S3** rest: S3.5 emails (the cloud templates wait for Resend as custom SMTP) and S3.6 roles.
3. **S4** onboarding and billing.
4. **S5.2** the raw store and the tables written down in ST4.
5. **S8** engine: merge `parked/s8-engine-core`, then build runway, forecast, scenarios and saved runs.
6. **S2** vision session, before S9.
7. **S9**, **S10**, then **S6** and **S7** (merge `parked/s6-s7-connectors`), then **S11** (merge `parked/s11-ai-cfo`), then S12 onward.

## After ST7: the database moves to the cloud

Arnav, 19 Nov: "local" meant local code, not a database in Docker. The app now uses the cloud project StratiqAI; the local stack is stopped and used only by CI; database tests run in CI only; the app's emails print to the server log locally. Practice Co was copied to the cloud; the test logins were not (their passwords are in the repo). See [`../runbooks/local-setup.md`](../runbooks/local-setup.md).

## Checks at the end (ST7.2)

Run from a fresh clone of `main`, with no real keys (as CI runs): `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint` (import walls clean), `pnpm typecheck`, `pnpm test`, `pnpm test:rls` (128 database tests) and Playwright. One database test counted every lead in the table, so leads left by local end-to-end runs failed it; it now counts only its own lead. Playwright: 148 passed, 1 skipped by design (the form's fallback, which runs only when the app is down). The invite-email test failed once because the local Supabase containers dated from 18 Nov, before the email templates existed; restarting the local stack (`pnpm db:stop`, `pnpm db:start`, data kept) fixed it. After pulling new templates, restart the local stack.
