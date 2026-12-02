> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/09-recommended-flow.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# The recommended flow, chunk by chunk

Back to the [master plan](README.md) · how we work: [`08-how-we-work-sprint-by-sprint.md`](08-how-we-work-sprint-by-sprint.md) · lessons: [`10-lessons-learned.md`](10-lessons-learned.md)

Each sprint's full page (simple words, dependencies, every block) is in [`sprints/`](sprints/README.md); the dependency map is in [`sprints/README.md`](sprints/README.md#the-dependency-map).

**This is a recommendation. Arnav controls the flow** and takes from it what he wants. The session keeps the **State** column current after every chunk. States are as of 20 Nov 2026, from the repo's `PROGRESS.md`.

**What each action means:**
- **Brief:** the chunk is done; the session explains what it did.
- **Brief + flaws:** it's done, but something is missing or wrong; the session explains it and proposes fixes.
- **Explain → go:** it isn't built; the session explains it and builds it on "go".
- **Arnav directs:** a frontend piece; Arnav shapes the look before anything is built.

## The flow at a glance

```
S0 brief → S1 brief → S2 Arnav directs the frontend (incl. the website, W1/W2) → S3 brief + finish S3.5, S3.6
→ S4 → S5 brief + finish S5.2, S5.5 → S6* → S7* → S8 → S9 → S10 → S11 → S12 → S13 → S14 → S15 → W3 → S16
```

\* **The one place I'd suggest breaking number order:** S6 (live Stripe) needs a Stripe platform account with Connect, and S7 (live QuickBooks) needs the Intuit developer app and sandbox. Both are the owner's to provide. If they aren't ready when we reach S6, brief S6 and S7 (their early code is parked), then go S8 → S9 → S10, and come back to S6 and S7 when the accounts arrive. This was Arnav's order on 19 Nov; it is his call again at that point.

## Sprint by sprint

### [S0 · Home base](sprints/S00-home-base.md): **brief + flaws** (briefed and closed 20 Nov: [the walk section of S0's page](sprints/S00-home-base.md#the-walk-briefing-arnavs-words-what-was-done); the blocked items wait on the owner)

| Chunk | State | In the walk |
|---|---|---|
| S0.1 Repo and docs home | Done. The Project board (S0.1.6) was created on 20 Nov, after Arnav added the `project` scope | Brief |
| S0.2 Accounts and access | Partly. Blocked: S0.2.2 (Stripe platform with Connect), S0.2.3 (billing Stripe test account), S0.2.4/S0.2.5 (Intuit app and production review) | Brief + who unblocks each |
| S0.3 Decisions | Done, except S0.3.3 (the owner call, 20 Nov) | Brief; record the call's answers |
| S0.4 Reference library | Done | Brief |
| S0.5 Spikes | Partly. Blocked: S0.5.1 live half, S0.5.2, S0.5.4 (they need the Stripe and Intuit accounts) | Brief + what each spike proved |
| S0.6 How we work | Done, then rewritten in stabilization; now this markdown flow. The walk's setup merged 20 Nov (PR #387) | Brief |

### [S1 · Skeleton that runs](sprints/S01-skeleton-that-runs.md): **brief** (briefed, fixed and closed 20 Nov: [the walk section of S1's page](sprints/S01-skeleton-that-runs.md#the-walk-briefing-arnavs-words-what-was-done))

| Chunk | State | In the walk |
|---|---|---|
| S1.1 Monorepo | Done | Brief |
| S1.2 Supabase | Done; since 19 Nov the app uses the cloud project and only CI uses a local stack | Brief (explain the cloud switch) |
| S1.3 Local services | Done (Inngest jobs; emails print to the log locally) | Brief |
| S1.4 Quality gates | Done (lint, typecheck, tests, gitleaks, CI) | Brief |
| S1.5 Shells | Done (the empty app and website) | Brief |
| S1.6 Docs | Done. The lane chunks S1.7–S1.10 were retired in stabilization | Brief |

### [S2 · The frontend, Nova-based, directed by Arnav](sprints/S02-the-frontend-nova-based-directed-by-arnav.md): **Arnav directs**

| Chunk | State | In the walk |
|---|---|---|
| S2.0 What exists today | Started 21 Nov: housekeeping done; Nova shown running next | Brief: show each piece running |
| S2.1 Arnav opens each piece | S2.1.1 decided 21 Nov: Nova is the base as it is; the study's features go in, even as placeholders | Arnav directs, piece by piece |
| S2.2 Bring Nova into the real app | S2.2.1 and S2.2.6 built 21 Nov (PR #393); S2.2.2 next | Explain → go |
| S2.3 Onboarding and admin in the new look | Not started | Arnav directs → go |
| S2.4 The website, redone (W1 and W2 reopen here) | The old site is built; to be redone | Arnav directs, page by page → go |
| S2.5 Checks and the first-look test | Not started | Explain → go |
| S2.6 From the competitor study: the app's pieces on the mock run (added 20 Nov) | Not started | Arnav directs → go |
| S2.7 From the competitor study: the website's pieces (added 20 Nov; words in W1.4, demo site in W2.5) | Not started | Arnav directs → go |
| S2.8 From the competitor study: placeholders for what arrives later (added 21 Nov) | Not started | Arnav directs → go |

### [S3 · Accounts, invites and the admin console](sprints/S03-accounts-invites-and-the-admin-console.md): **brief + finish**

| Chunk | State | In the walk |
|---|---|---|
| S3.1 Data model for people and companies | Done (plus security fixes in stabilization) | Brief |
| S3.2 Sign-in flows | Done | Brief |
| S3.3 Lead capture | Done | Brief |
| S3.4 Admin console v0 | Done (its look is restyled in S2.3) | Brief |
| S3.5 Emails (Resend; also unlocks the cloud email templates) | Built and merged 23 Nov (PR #400). The cloud SMTP and templates wait on Arnav's dashboard steps | Done |
| S3.6 Tests and docs (incl. roles) | Built and merged 23 Nov (PR #401) | Done |

### [S4 · Onboarding and billing](sprints/S04-onboarding-and-billing.md): **explain → go**

| Chunk | State | In the walk |
|---|---|---|
| S4.1 Onboarding state | Not started | Explain → go |
| S4.2 Onboarding screens (look from S2.3) | Not started | Arnav directs → go |
| S4.3 Billing (StratiqAI charging clients) | Some groundwork (`packages/billing` signature check). Needs a billing Stripe test account and prices (owner) | Explain → go, or wait for the account |
| S4.4 Keeping the two Stripes apart | Import walls already in place | Brief + finish |
| S4.5 Tests and docs | Not started | Explain → go |
| S4.6 From the competitor study: "reading your books" counters, the read-only line, time to first numbers (added 20 Nov) | Not started | Explain → go |

### [S5 · One shape for data](sprints/S05-one-shape-for-data.md): **brief + finish**

| Chunk | State | In the walk |
|---|---|---|
| S5.1 Close the data decisions | Done (Arnav decided all 20 on 19 Nov) | Brief |
| S5.2 Canonical schema (raw store, cleaned ledger) | Built and merged 26 Nov (#403), in the cloud | Done |
| S5.3 Metric source map as code | Done | Brief |
| S5.4 Practice company and answer key | Done; the answer key waits for the owner's sign-off | Brief + chase the sign-off |
| S5.5 Fixtures | S5.5.1 loader done 26 Nov, practice company loaded in the cloud; S5.5.2 Northstar moved to S8; S5.5.3 raw API files exist | Done |

### [S6 · Live Stripe](sprints/S06-live-stripe.md): **done 27 Nov** (on the sandbox key; one-click waits for the owner's platform account)

| Chunk | State | In the walk |
|---|---|---|
| S6.1–S6.4 Connect, first load, keep fresh, raw → cleaned | 27 Nov: the Stripe library is back on `main` (#405); raw → cleaned built (#406); the stores on the database (#407); the sync jobs, webhook and Refresh now (chunk D), run live into Sandbox Co; one-click connect waits for the owner's platform account | Build chunk by chunk on go |
| S6.5–S6.6 Sync status, tests | Done 27 Nov: the live Connections row (#409) and the checks, MRR $17,200 = Stripe's (chunk F) | Done |

### [S7 · Live QuickBooks](sprints/S07-live-quickbooks.md): **done and closed 29 Nov** (on the Intuit sandbox keys; production keys and Intuit's review wait for the owner)

| Chunk | State | In the walk |
|---|---|---|
| S7.1–S7.4 Connect, first load, keep fresh, cleaned ledger | Done 29 Nov: the library (#413), the cleaned ledger (#414), the stores (#415), Connect and the jobs (#416), the live connect on Intuit's sandbox; payouts matched to deposits (chunk G) | Done |
| S7.5–S7.6 Tie-out checks, status and approval | Done 29 Nov: the tie-out (#417), the live Connections row (#418), the checks and the owner's export reproduced (#419); Intuit's production review stays the owner's (S7.6.3) | Done |

### [S8 · Engine v1](sprints/S08-engine-v1-one-set-of-numbers.md): **done and closed 30 Nov** (six chunks, #421–#430; every answer-key row matches; the owner's sign-off on the key is still open)

| Chunk | State | In the walk |
|---|---|---|
| S8.1–S8.2 Rules and today's numbers | 29 Nov: chunk A, on Arnav's go: the core brought back from `parked/s8-engine-core`, net income checked against QuickBooks, the front door and the principles page; 1,500 of the answer key's 2,162 rows match. S8.1.3 (the database loader) moved to chunk C; merged 29 Nov, [#421](https://github.com/ARNAV2684/StratiqAI/pull/421) | Done |
| S8.3 Runway and forecast | 29 Nov: chunk B, on Arnav's go, test-first: current and projected runway, the growth windows, Base/Best/Worst with their source windows, the caps, the 24-month forecast and the confidence labels; every runway and forecast row of the answer key matches (2,111 of 2,162 rows); merged 29 Nov, [#423](https://github.com/ARNAV2684/StratiqAI/pull/423) | Done |
| S8.4 Saved engine runs (and S8.1.3, the loader) | 29 Nov: chunk C, on Arnav's "Start chunk c": results filed by ID with a label; `engine_runs`, `engine_results`, `result_sources` (never changed or deleted; in the cloud after CI, on his word); the loader reads only what the metric map allows; the run job after every sync; a failed run saved, the last good one kept; merged 29 Nov, [#424](https://github.com/ARNAV2684/StratiqAI/pull/424) | Done |
| S8.5 Golden tests, Northstar, the back-test, rule tests | 29 Nov: chunk D, on Arnav's go, test-first at his four seams: Northstar from the Drive sample (every planted problem flagged, MRR equal to its sheet), a new double-refund check, the back-test as of 19 May 2026 (`docs/engine/backtest.md`), 5,200 made-up companies a run; the rule tests found a Base gap, fixed (rules `2026.11.29-1`); merged 30 Nov, [#425](https://github.com/ARNAV2684/StratiqAI/pull/425) | Done |
| S8.6–S8.7 Matching Stripe/QuickBooks, engine API | 30 Nov: chunk E, on Arnav's "Go chunk e", test-first at his seams: our MRR against Stripe's with every cent of the gap explained per subscription, revenue against QuickBooks' with the over-10% gap and its reason saved (alert in S13), `docs/engine/differences.md`, the read API `@stratiq/db/engine-runs` with the drill-down one page at a time, reads scoped by company (pgTAP 0017), changes during the day re-run the engine (labelled `webhook`); all 2,164 answer-key rows match; merged 30 Nov, [#426](https://github.com/ARNAV2684/StratiqAI/pull/426); its migration in the cloud on his word | Done |
| S8.8 From the competitor study: track record, evidence counts, honest-state status, insight and good-news facts, AI and cloud spend (added 20 Nov) | 30 Nov: chunk F, on Arnav's go, test-first at his seams ("Answer key + made-up cases"): evidence counts and honest states in the read API, insights, good news, AI and cloud spend, the hire input for Custom, the track record ("Real cash 3 months on": 18 of 21 on the practice company); saved as more result rows, no database change; all 2,305 answer-key rows match; merged 30 Nov, [#430](https://github.com/ARNAV2684/StratiqAI/pull/430) | Done |

### [S9 · Dashboard on real numbers](sprints/S09-dashboard-on-real-numbers.md): **Arnav directs → go**

**Briefed 30 Nov** (chunks A–H on its page). **All built and merged by 2 Dec:** A real numbers (#431), B the shell (#437), C Home (#439), D the rooms (#443), E the drill-down (#446), F quality (#451, Wave 3's gate), G a real company's facts (#452), H the first-look script (#453), and the follow-up with S10's three saved figures (#455, `main` `03acfae`). Arnav directed every screen. **Left:** the founder first-look sessions (Arnav's own, from `docs/design/first-look-test.md`), then S9's six-point demo walk; Arnav, 2 Dec: "After founder sessions (Recommended)". Then his "Move to the next sprint".

### [S10 · Scenarios and financial memory](sprints/S10-scenarios-and-financial-memory.md): **explain → go; Arnav directs the screens**

30 Nov: briefed. **The backend is merged:** A the model page (#433), B the store (#436, in the cloud via #440), C rules and trial runs (#441), D save with a reason and the decisions read API (#445, in the cloud via #447), and E0 the three saved figures for S9's screens (#454, 2 Dec). **Wave 3, turn 2:** the screens, chunks E (the scenarios page), F (save, versions, history) and G (the end-to-end path, run by hand). They start after S11's chat screens merge (Arnav, 2 Dec: "One at a time (Recommended)"), each on his go; the editor's input limits are settled when he directs the editor.

### [S11 · Nova, the grounded AI CFO](sprints/S11-grounded-ai-cfo-chat.md): **brief the parked part, then go**

| Chunk | State | In the walk |
|---|---|---|
| S11.1–S11.3 Tools, answer pipeline, number checker | 30 Nov: brought onto `main` from `parked/s11-ai-cfo` with S11.6.1/.2/.4, S11.7 and S11.8.3/.4 as [#429](https://github.com/ARNAV2684/StratiqAI/pull/429) (`bbf077b`); the release bar accepted by Arnav; draft #380 closed, its branch kept. Next: S11.8.1, S11.8.2, S11.8.6 in the fresh `w2-s11` session | Done (Wave 1 part) |
| S11.4 Chat screens (Nova's console and companion), with S11.8.5 and S11.3.4 | **Wave 3, turn 1.** Stream `w3-s11-chat` started 2 Dec on Arnav's "Yes, start it now"; it briefs him first, each chunk on its own go | Arnav directs → go |
| S11.5–S11.7 Conversations, evaluation, safety | Done: S11.5 chats saved, limits, delete (#444, #448, #449, in the cloud); S11.6 the question bank, in CI on the free stand-in (#429, #442); S11.7 safety (#429) | Done |
| S11.8 From the competitor study: the fuller answer card, "how sure", the clarifying question, "do" requests (added 20 Nov) | Done for the backend: S11.8.1–S11.8.4, S11.8.6 (#429, #438). S11.8.5 (the screens) is in turn 1. S11.8.7 and the scenario tools moved into Wave 3 (Arnav, 2 Dec), after the chat screens merge | Explain → go |

### S12 to S16: **explain → go**

| Sprint | State |
|---|---|
| S12 Memory that compounds (Nova's Memory page, ported in S2, gets real memories; S12.8, added 20 Nov, adds the track record panel) | Not started |
| S13 Watch: Action required and the morning email (from Nova's Alerts; S13.5, added 20 Nov, adds good-news items and a "runway moved by a month or more" item, which Arnav put in V1 on 20 Nov, L20, S13.5.6) | Not started |
| S14 Hardening and trust (S14.7, added 20 Nov: the Security page facts) | Not started |
| S15 Staging, the back-test and the owner's test | Not started |
| W3 Launch the site (needs the owner's DNS) | Checklist prepared |
| S16 First real founder (needs Intuit production approval and Stripe live) | Not started |

## The order within a sprint (default)

1. Brief the done chunks first, so Arnav has the context.
2. List the flaws, then fix them on "go".
3. Then the new chunks in number order (S3.5 before S3.6), each explained before it is built.
4. Frontend chunks: the look is directed by Arnav before any build.
