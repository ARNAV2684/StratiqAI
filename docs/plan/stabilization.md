> **Copy. Do not edit here.** The source of truth is Arnav's `STABILIZATION-PLAN.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# StratiqAI V1 · Stabilization plan

**Status:** draft for Arnav's approval (19 Nov 2026). Nothing in it has started.

**Source of truth:** this file and the master plan live in `C:\Users\arnav\Downloads\StratiqAI\` (`master-plan\` and this file). The repo's `docs/plan/` is only a mirror, refreshed from here and marked as a copy.

**Arnav's answers so far (19 Nov):**
- The overnight session is closed.
- Early code gets **fixed, then moved off `main`** onto parked branches. When its sprint comes, that sprint only merges it back; it doesn't fix it again.
- Claude merges each chunk on green CI.
- The `master-plan\` folder in Downloads is the source of truth.

**Repo:** `ARNAV2684/StratiqAI`, local clone `C:\Users\arnav\Downloads\StratiqAI\stratiqai-v1\`.

## Why this plan exists

On 19 Nov, one session ran the master plan overnight, unsupervised, and stopped at 07:42 IST with no morning report. The code it wrote is mostly good. What it got wrong is order and authority:

- It ran sprints in parallel "lanes" from S1 onward. It built the AI CFO (S11) before the engine (S8), and connectors (S6, S7) on top of tables that don't exist (S5.2).
- It closed blocks that were yours to decide. It took 43 decisions on its own. It marked screen specs "frozen" before your vision session or the first-look test.
- It left 6 worktrees of unmerged or uncommitted work, one open PR with a conflict, stale progress logs, and a cloud database that lags the local one.
- It left a few real bugs, mostly security: membership rows, invites, the Stripe signature check, the AI number checker.

This plan fixes all of that, sprint by sprint **in master-plan order**. When it ends, `main` tells the truth about where the product stands, and the normal plan resumes from the earliest unfinished sprint.

## How we work during stabilization

1. **One stabilization sprint at a time.** At the end of each one I give you a summary: what changed, the PRs, what I asked you and what you answered, and what's still open. **The next sprint starts only after you approve it.**
2. **One chunk is one branch and one PR.** It needs green CI, and I merge it with a merge commit. No parallel writers. Subagents are only used to read or review.
3. **Your decisions come back to you.** Anything the overnight run decided that was yours (an `OWNER` or `DEC` block, an approval, a "provisional" ADR) gets asked again. The question goes to you at the start of the sprint it belongs to, with a recommendation and the run's choice shown. Your answer overrides the run's choice, and the code or docs change to match.
4. **Nothing ahead of plan stays on `main`.** Code the run built ahead of plan order (S6, S7, S8, S11) is fixed now, then moved to a `parked/*` branch. Its issues stay open with the `parked` label. When its sprint comes, that sprint updates the parked branch from `main`, checks it still passes, and merges it, with no re-fixing.
5. **No history rewriting.** No force-push, no rebasing of merged history, no skipped hooks. Mistakes get fixed with new commits.
6. **Nothing outward-facing.** No deploys, no emails to anyone, no changes to the Stripe sandbox. The old vendor's assets are never touched.
7. **Plan changes** are made in your `master-plan\` folder first, with your OK, then mirrored into the repo.

### New issue labels (created in ST0)

| Label | Meaning |
|---|---|
| `needs-arnav` | A decision or approval waiting for you |
| `needs-owner` | Waiting for Anshuman (the Friday call or later) |
| `parked` | Fixed code for this block waits on a `parked/*` branch until its sprint merges it |
| `stabilization` | Work from this plan |

---

## ST0 · Freeze and safety net (no behaviour changes)

**Goal:** nothing can be lost, nothing else is writing to the repo, and the starting point is recorded.

| ID | Block | Done when |
|---|---|---|
| ST0.1 | Confirm the overnight session is closed, so it can't wake up and merge again | **Done: you confirmed on 19 Nov** |
| ST0.2 | Tag the current `main` as `pre-stabilization` | Tag pushed |
| ST0.3 | Rescue every worktree onto its own pushed branch, exactly as found: `rescue/s8-engine-core`, `rescue/s11-3-checker`, `rescue/s3-4-admin-console`, `rescue/s2-6-prototype`, `rescue/s6-4-stripe-mappers`. Uncommitted files are committed as "WIP: rescued as found" | 5 branches on GitHub; `w2-site` already merged, so nothing to rescue |
| ST0.4 | Remove the 6 worktrees and the local branches already merged; drop the stray local edit to `scripts/gh/merge-queue.mjs` (the file goes in ST1) | `git worktree list` shows only `main` |
| ST0.5 | Write `docs/sprints/STATE-2026-11-19.md`: the honest snapshot (the audit: what exists, what works, what doesn't, every bug found) | Merged |
| ST0.6 | Make the repo's `docs/plan/` an exact mirror of your `master-plan\` folder plus this plan, with a banner on each file saying "Copy. The source is Arnav's master-plan folder." Today the seven sprint files are identical. Only `README.md` differs: the run marked it "approved" and repointed its input links to `docs/reference/`. The run also added `definition-of-done.md` and `how-we-work.md` (S0.6), `kickoff-prompt.md` and `lanes.md`. You see these four files in ST1 and decide whether each stays. Then create the four labels | Merged |
| ST0.7 | Turn sign-ups off on the cloud Supabase project and set the site URL (**your manual step**: dashboard, Authentication → Sign-ups off; Site URL `http://localhost:3000`) | You confirm |

---

## ST1 · S0 and S1 cleanup (home base and skeleton)

**Goal:** the repo's rules, tooling and tracker match how we now work, and the S0/S1 decisions are confirmed by you.

**Chunk ST1.A · How we work, for real**

| ID | Block |
|---|---|
| ST1.A.1 | Rewrite `CLAUDE.md`: one session, one sprint at a time, your approval between sprints, never close `OWNER`/`DEC`/approval blocks without you, no parallel lanes, no `early-code` counted as done |
| ST1.A.2 | Remove the lane machinery: `scripts/gh/merge-queue.mjs` and its lane lists, `docs/plan/lanes.md`, `docs/sprints/lanes/*`. Keep `ship.mjs` and `create-sprint-issues.mjs` only if they still make sense for one session; otherwise remove |
| ST1.A.3 | Record S1.7–S1.10 (the run's invented chunks) in `docs/sprints/S1.md` as "added overnight, reversed in ST1" |
| ST1.A.4 | Rewrite `docs/sprints/PROGRESS.md` from the truth: real status per sprint and chunk, `early-code`, blocked items, what's next |
| ST1.A.5 | `CHANGELOG.md`: real entries for everything merged so far |

**Chunk ST1.B · Tooling fixes**

| ID | Block |
|---|---|
| ST1.B.1 | `apps/app/tsconfig.json`: stop including `.next/types`, so a stale local build can't fail typecheck |
| ST1.B.2 | CI: pin the gitleaks version and pin actions to commit SHAs |
| ST1.B.3 | `packages/jobs`: remove the every-minute "hello" cron (keep a manual test job) |
| ST1.B.4 | `/api/health`: public answer is just "ok"; the detail about which keys are configured only shows locally |
| ST1.B.5 | Fix doc drift: `docs/sprints/lanes/accounts.md` (if kept), and the "20 Nov" date in the cloud migration log |

**Chunk ST1.C · Your S0 decisions (asked again)**

These are the S0 tooling ADRs the run marked "provisional". The plan recommended each one, and the run took that recommendation. For each, you answer accept or change; the ADR becomes Accepted or is rewritten, and code changes if you change it.

| ADR | Decision the run took |
|---|---|
| 0016 | pnpm workspaces + Turborepo |
| 0017 | Next.js App Router + TypeScript + Tailwind (it installed Next 16.4 and Tailwind 4.3) |
| 0019 | Tailwind + Radix/shadcn-style primitives under our own design system |
| 0020 | Inngest for background jobs |
| 0021 | Connection tokens in Supabase Vault behind a "secret store" interface |
| 0022 | Stripe one-click = Connect OAuth, read-only |
| 0023 | Billing gets its own Stripe test account (DEC-09) |
| 0024 | Claude Sonnet 5.5 for chat, Haiku 5.5 for background |
| 0026 | Resend + React Email |
| 0027 | PostHog (privacy settings, no financial data in events) |
| 0028 | Sentry |
| 0032 | No CSV upload in V1 |

Still open and staying open: 0025 (embeddings, decided in S12), 0031 (domains, needs the owner), 0033 (cloud ownership, needs the owner).

**Chunk ST1.D · Issue tracker**
- Add the new labels to the S0 issues still blocked (#7, #11, #12, #13, #14, #21, #29, #30, #32), saying who unblocks each.
- Check that milestones S9, S10 and S13–S16 having no issues yet is correct: issues are created when a sprint starts. Note this in PROGRESS.

**Done when:** CI green on `main`; `CLAUDE.md` and PROGRESS describe the real way of working; every S0/S1 ADR is Accepted by you or changed.

---

## ST2 · S2 (design): give your decisions back

**Goal:** S2 shows its true state. Your vision session, principles, AI CFO name and first-look test are yours again, and nothing is frozen.

| ID | Block |
|---|---|
| ST2.1 | Reopen #67 (S2.1.2 principles) and #68 (S2.1.3 AI CFO name, ADR-0029 back to **Open**); label `needs-arnav` |
| ST2.2 | Reopen #69 (S2.2.1 Stripe walkthrough: closed without screenshots) and #70 (S2.2.2 QuickBooks walkthrough: no sandbox yet; blocked on the Intuit sandbox) |
| ST2.3 | Remove "frozen" from all 12 screen specs in `docs/design/screens/`; mark them "Draft: waiting for your vision (S2.1.1) and the first-look test (S2.6)"; reopen #86–#92 (the specs exist, the freeze doesn't) |
| ST2.4 | ADR-0040 (sidebar rooms): back to you; S2.3 issues reopened only if you change the rooms |
| ST2.5 | The app's placeholder room pages and hand-built shell are recorded as "not the design". They are replaced in S2.6/S9 with the `packages/ui` shell, not now |
| ST2.6 | `rescue/s2-6-prototype` becomes `parked/s2-6-prototype` for S2.6, with its debug test (`e2e/design-zz-debug.spec.ts`) removed |
| ST2.7 | `packages/ui` stays as the base. Your vision restyles it through tokens |

**Asks for you, at the start of ST2:**
1. Do you want to run your vision session (S2.1.1) now, or later and keep S2 open?
2. Principles draft (`docs/design/principles.md`): accept, edit, or rewrite in your vision session?
3. AI CFO name and persona: the run used plain "AI CFO". Nova, a new name, or decide later?
4. Sidebar rooms: Home, Cash & runway, Revenue, Spending, Scenarios, Ask, plus Action required, Connections, Settings. Keep or change?
5. Stripe walkthrough screenshots: can you sign in to the Stripe sandbox dashboard in the browser pane so I can capture them? (Read-only)

**Done when:** S2 issues show the truth; no spec says "frozen"; your answers are recorded as ADRs.

---

## ST3 · S3 (accounts, invites, admin): security fixes and finishing what's half-done

**Goal:** the accounts foundation is secure, local and cloud match exactly, and the S3 work the run left hanging is either merged or tracked.

**Chunk ST3.A · Security fixes (new migration plus pgTAP tests for each)**

| ID | Fix |
|---|---|
| ST3.A.1 | **Memberships:** company admins can only change `role`. Today they can change `user_id`, which puts any login into their company without an invite. Narrow the UPDATE grant to `(role)` |
| ST3.A.2 | **Invites:** admins can no longer set `expires_at`, `email`, `company_id` or `invited_by` by hand. Invites are created and changed only through a server function that sets them |
| ST3.A.3 | **Invite acceptance:** per your answer below, either keep the silent join at sign-in or add an explicit "Join {company}?" step |
| ST3.A.4 | **Audit log:** IP and user agent come from the server request, not client-supplied `x-sq-*` headers |
| ST3.A.5 | **Invite copy:** the UI's "24 hours" matches the real expiry (your answer below) |
| ST3.A.6 | Regenerate DB types; RLS check plus pgTAP all green |

**Chunk ST3.B · Local and cloud in sync**

| ID | Block |
|---|---|
| ST3.B.1 | Make the cloud's migration history identical to the repo. Today the cloud has 9 migrations with different version IDs, and it lacks `accept_invites` and `advisor_fixes`. The method is chosen in the chunk: either rename local files to the cloud's versions, or repair with the Supabase CLI (needs your access token) |
| ST3.B.2 | Apply the missing migrations plus ST3.A to the cloud; security advisors must come back clean. Today they flag `open_break_glass` and `close_break_glass` as callable by any signed-in user |
| ST3.B.3 | `docs/runbooks/supabase.md`: a correct cloud migration log |

**Chunk ST3.C · Finish S3.3 and S3.4 (left half-done)**

| ID | Block |
|---|---|
| ST3.C.1 | PR #367 (S3.3 lead capture): rebuild it on current `main`, regenerate the lockfile, fix the rate limit so all website traffic doesn't share one bucket, then review and merge |
| ST3.C.2 | `rescue/s3-4-admin-console` (about 1,200 lines including `convert_lead_to_client`): review, run its pgTAP test, finish, merge as S3.4 |
| ST3.C.3 | ADR-0060 (auth links and sessions): to you for accept or change |
| ST3.C.4 | Decide where billing tables live: the plan says a `billing` schema, the conventions doc says `billing_` tables in `public` (your pick below). Fix the doc |

S3.5 (emails through Resend) and S3.6 (full end-to-end tests and diagrams) are normal S3 work, not stabilization. They're done after stabilization in plan order.

**Asks for you, at the start of ST3:**
1. When an invited person signs in, join the company silently, or show a "Join {company}?" confirm step? *(Recommended: confirm step.)*
2. Invite expiry: 24 hours, 72 hours, or 7 days? *(Recommended: 72 hours.)*
3. Billing tables: separate `billing` schema or `billing_` prefix? *(Recommended: separate schema, as the plan says; it's a harder wall between the two Stripes.)*
4. To repair the cloud migration history with the CLI, I'd need a Supabase access token from you, set as an environment variable. Or I can use the rename method, which needs nothing from you.

**Done when:** advisors clean on cloud; local and cloud migration lists identical; #367 and S3.4 merged; ST3.A has tests.

---

## (S4 · Onboarding and billing: nothing was built, so nothing to stabilize.) ADR-0030 (prices) is asked at S4, with the owner.

---

## ST4 · S5 (one shape for data): your data decisions, and honesty about the gap

**Goal:** every engine-meaning decision is yours, and the repo admits the S5.2 canonical tables don't exist yet.

**Chunk ST4.A · The data decisions (the most important review in this plan)**

We go through these together, a few at a time. For each I show you what the run decided, the rule it came from, the effect on the numbers with a practice-company example, and my recommendation. Your answer makes it Accepted or rewrites it. If any answer changes a number, the answer key is regenerated and the change is listed.

| ADR | What it decides |
|---|---|
| 0041 | Metric Source Map follows the questionnaire on seven points |
| 0042 | D4: dates, the cash anchor, stale data (48 hours) |
| 0043 | D5: Stripe MRR and churn policy |
| 0044 | D8: account mapping |
| 0045 | D9: API equivalence proven by tie-out checks |
| 0046, 0032 | No CSV upload in the data model |
| 0047 | Map-only metrics: which are in V1 |
| 0048 | Growth and runway under 6 months of history |
| 0049 | The 18 unclear points, plus 0050–0059 (one per point): credit cards in Cash Burn, monthly Operating Net Burn, Cash Revenue, when cash "runs out", base window, invoice month, look-alike duplicates, rounding, flag counting, fixed checks and thresholds |
| 0034 | Open Metric Source Map items |

Two points the audit raised that you also decide:
- **MRR and `uncollectible` invoices:** today an invoice that fails all retries drops out of MRR. Does that break your rule that "failed payments don't change MRR"?
- **The Best scenario uses full-history growth of 18.4% a month.** That's inflated by growing from one customer, though capped at 20%. Keep it, or cap Best differently?

**Chunk ST4.B · Fix the records**

| ID | Block |
|---|---|
| ST4.B.1 | Reopen S5.1.1, S5.1.4 and S5.1.5 if you change their ADRs; S5.1.2 and S5.1.3 stay open with `needs-arnav` / `needs-owner` |
| ST4.B.2 | Docs: remove references to a `fixtures/` folder that doesn't exist; say plainly that the S5.2 tables (`connections`, `raw_records`, `qb_*`, Stripe tables) are not built and that the metric map points at tables still to come |
| ST4.B.3 | Answer key: label it "awaiting owner sign-off" (S5.4.5); list the edge cases it doesn't cover yet (payouts crossing a month end, deferred revenue), to add in S5 |
| ST4.B.4 | Check the metric-map guard on `main` (S5.3) still passes on its own once the S8 core is parked |

**Done when:** every S5 ADR is Accepted by you or changed; answer key regenerated if anything changed; docs honest about S5.2.

---

## ST5 · S6, S7, S8, S11: fix the early work, then park it off `main`

**Goal:** everything built ahead of plan is fixed now and moved to a `parked/*` branch. `main` holds only work in plan order. When each sprint comes, it merges its parked branch, with no re-fixing.

**How each area is parked:**
1. Fix every known issue on a `fix/*` branch, with tests.
2. Review it and run all checks.
3. Push the result as `parked/<sprint>-<name>`.
4. Open one PR that removes the early code (and its docs) from `main`.
5. Merge that PR with green CI.
6. Label its issues `parked`, with a comment naming the branch.

Each sprint later: update the parked branch from `main` (only conflicts, no re-fixing), run the checks, merge.

**Sprint order after stabilization (your answer, 19 Nov):** S8 → S9 → S10 → S6 → S7 → S11. So `parked/s11-ai-cfo` is stacked on `parked/s8-engine-core`, and S11 merges after S8. Draft PRs keep CI on each parked branch: #378 (connectors), #379 (engine core), #380 (AI CFO).

**What stays on `main`** because it belongs to S1 (in order): the two webhook routes (`/api/webhooks/billing`, `/api/webhooks/stripe-data`) with their signature check, and the import-wall config. The stripe-data route currently imports its signature check from `packages/connectors`, so that one small function moves to where S1 needs it before the package is parked.

**Chunk ST5.A · Connectors (S6, S7) → `parked/s6-s7-connectors`**

| ID | Fix |
|---|---|
| ST5.A.1 | Stripe webhook signature check accepts multiple `v1=` values (secret rotation), in both copies (data and billing), with tests |
| ST5.A.2 | Pin the Stripe API version in the data client |
| ST5.A.3 | QuickBooks token refresh: add a lock that works across processes, behind the same storage interface, with an in-memory version for tests. The real database lock is a small adapter on the S5.2 tables (see "can't be finished yet" below) |
| ST5.A.4 | QuickBooks webhook: check Intuit's current payload format (the older format vs CloudEvents) and support what Intuit sends today |
| ST5.A.5 | ~~The Stripe client's "test keys only" guard gets a documented switch for launch~~. **Your answer (19 Nov):** no switch; the client stays test-only, and lifting it is a reviewed S16 launch block (ADR-0072, "Launch") |
| ST5.A.6 | Remove the padding test (`src/index.test.ts`) |
| ST5.A.7 | ADRs 0070–0073 (connectors as a library, OAuth state, Stripe client guards, QuickBooks ledger by month): to you |
| ST5.A.8 | `rescue/s6-4-stripe-mappers`: delete (about 50 lines, no tests, a wrong shortcut). Recorded in the log |
| ST5.A.9 | Park: `packages/connectors` and the connector docs leave `main`. The S6 and S7 issues get the `parked` label, and the S6/S7 issues closed ahead of plan are reopened |

**Chunk ST5.B · Engine (S8) → `parked/s8-engine-core`**

| ID | Fix |
|---|---|
| ST5.B.1 | Start from `rescue/s8-engine-core` (matches the answer key on 1,500 of 1,500 rows) |
| ST5.B.2 | Fix the wrong test (ID sort order) and replace the meaningless "guard is live" test |
| ST5.B.3 | Wire the golden test: the engine is checked against the answer key on every run of `pnpm test` (`loadAnswerKey()` is never called today) |
| ST5.B.4 | The `uncollectible`-invoice MRR rule, per your answer in ST4 |
| ST5.B.5 | Park. The S5.3 metric-map guard stays on `main`, because it's S5 work |

Runway, forecast, scenarios and saved runs are **not built**. They are new S8 work, not fixes, so the S8 sprint builds them on top of the parked branch.

**Chunk ST5.C · AI CFO (S11) → `parked/s11-ai-cfo`**

| ID | Fix |
|---|---|
| ST5.C.1 | Align the AI's metric names and units with the engine's (11 IDs; bps vs ppm vs months×100), using the names in `parked/s8-engine-core` |
| ST5.C.2 | Replace the hand-made `practice-run.ts` (MRR $54.6k, not the practice company's $17.2k–$20.8k) with a run built from the real practice-company engine output; stop exporting it from the package |
| ST5.C.3 | Bring in `rescue/s11-3-checker` and fix it: "runway is 10 months" must fail when runway is 9.79 (never round runway up); match numbers by metric meaning, not value alone; direct unit tests for `check.ts` and `extract.ts`; fix the failing test; write `docs/ai/checker.md` |
| ST5.C.4 | Check the model IDs and prices in `config.ts` against Anthropic's current list |
| ST5.C.5 | ADRs 0024, 0090 and 0091 (models, AI facts and tools, answer pipeline): to you |
| ST5.C.6 | Park: `packages/ai`, `scripts/ai` and `docs/ai` leave `main`. The S11 issues closed ahead of plan (#304, #305, #306, #307, #311, #330) are reopened and labelled `parked` |

**Can't be finished yet: these need something that doesn't exist yet, so they're recorded on the parked branch and in the issue**

| Item | Waits for |
|---|---|
| The QuickBooks lock's database adapter, the Vault secret store, connections and raw tables, connect/callback routes, Inngest jobs, raw → cleaned mappers | The S5.2 tables and the S6/S7 wiring blocks (new work in those sprints, not fixes) |
| The AI reading a **saved** engine run from the database | S8.4 saved runs |
| Parsers checked against real QuickBooks responses | Your Intuit sandbox |

**Ask for you, at the start of ST5:** after stabilization, which order do sprints run in, one at a time? The plan ran Lane A (S6, S7) and Lane B (S8–S10) side by side.
- **S8 → S9 → S10 → S6 → S7 → S11** *(recommended: the engine and dashboard run on fixtures now, while the connectors wait for the Intuit and Stripe platform accounts)*
- or **S6 → S7 → S8 → S9 → S10 → S11**, following the plan's numbering.

**Done when:** all three parked branches are pushed, fixed and green; `main` has no S6/S7/S8/S11 code and is green; every affected issue is labelled `parked` with its branch named.

---

## ST6 · Website lane (W1, W2): your approvals

**Goal:** the site says only what you approved.

| ID | Block |
|---|---|
| ST6.1 | Reopen W1 approvals closed without you: message (#106), claims audit (#107; the owner review #108 stays open), tone (#109), DEC-04 website in code (#110, ADR-0018), site map (#111), URL plan (#112), wireframes (#115, #116), visual direction (#117), SEO baseline (#118). We go through them with the built site open at `localhost:3001` |
| ST6.2 | Pricing page: hide the prices or mark them "provisional" until DEC-16 is settled with the owner (your pick) |
| ST6.3 | Fix the hard-coded colours in `apps/web/src/app/globals.css` and `apps/web/src/lib/og.tsx` so they come from the shared tokens; use `packages/ui`'s `MetricCard` instead of the site's own copy |
| ST6.4 | W2.2.3 (form to lead to admin to email, end to end) runs once ST3.C lands |

**Asks for you, at the start of ST6:** the approvals in ST6.1, plus prices hidden or "provisional"?

**Your answers (19 Nov):** take the recommended option on each, as a **working baseline**. Stabilization only fixes the overnight run's work; when the master plan resumes you review every fix and all the UI, and decide tone, voice, look and backend needs then. So: the message (with "AI CFO" as a placeholder), the claims audit, tone, site map, URL plan, wireframes, visual direction and SEO baseline are approved as the baseline; ADR-0018 (site in code) is accepted; prices are hidden, the plans stay. You also shared cfo.ai as a possible hero reference: saved as ideas in `docs/website/reference-cfo-ai.md`, nothing built.

**Done when:** every W1 approval is yours; the site builds and its tests pass; no unapproved claim or price is shown.

---

## ST7 · Close-out

| ID | Block |
|---|---|
| ST7.1 | `rescue/*` branches are deleted once their contents are in a `parked/*` branch or merged. Remaining: `parked/s2-6-prototype`, `parked/s6-s7-connectors`, `parked/s8-engine-core`, `parked/s11-ai-cfo`, each listed in PROGRESS with the sprint that merges it |
| ST7.2 | All checks green from a clean clone: `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:rls`, Playwright |
| ST7.3 | `docs/sprints/STABILIZATION.md`: what changed, every decision you made, the PRs |
| ST7.4 | PROGRESS shows the next sprint in plan order; tag `stabilized` |
| ST7.5 | Owner-call list updated with what only Anshuman can answer (prices, domains, Intuit, answer-key sign-off, cloud ownership, claims) |
| ST7.6 | Your review list for when the master plan resumes: every working baseline taken during stabilization (website pages, screen specs, prototype, the cfo.ai ideas), so you can see all of it in one place before deciding. **20 Nov:** the review started, and Arnav decided on a frontend reset: Nova is the base of the app and he directs every frontend piece himself. The frontend items on this list move into the rewritten S2 (master plan, `sprints/S02-the-frontend-nova-based-directed-by-arnav.md`, S2.1). Nothing is deleted |

**After ST7:** the master plan resumes at the earliest unfinished sprint: S2 (your vision session) and the rest of S3 (S3.5, S3.6), then S4, S5.2 onward, in the order you choose in ST5.

---

## Manual steps only you can do (when each comes up)

| When | What |
|---|---|
| ST0 | Turn sign-ups off on cloud Supabase; set the site URL |
| ST2 | Optional: sign in to the Stripe sandbox dashboard in the browser pane for walkthrough screenshots |
| ST3 | Optional: a Supabase access token for the CLI repair |
| Any time | Optional: `gh auth refresh -h github.com -s project` for a Project board |
| Not needed for stabilization | Intuit developer app and sandbox, Stripe Connect platform account, billing Stripe account, Anthropic API key |
