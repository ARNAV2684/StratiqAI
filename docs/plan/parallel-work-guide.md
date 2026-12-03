> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/parallel-work-guide.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Parallel work guide: Waves 1 to 5 (S8 F to S13)

**Rewritten 30 Nov 2026, in depth, on Arnav's ask:** "The main session will be wave 1, and below it, there will be parallel streams which are covering wave 1. Similarly for wave 2, then wave 3, then wave 4, then wave 5."

**The hard rule (Arnav):** two streams run at the same time only when their tasks don't overlap, so there's no conflict. In this guide, "overlap" means the two tasks edit the same files, or one task needs something the other hasn't finished.

**Nothing in this guide starts on its own.** Every wave, stream, session, worktree or branch starts only on Arnav's "go", naming what to start (lessons E40, E42).

Where we are (30 Nov):
- S8 chunks A–E are on `main` (#426; CI green, run 46304523702).
- S8 chunk F runs in Arnav's own session. Chunk E's follow-up PR #427 (its cloud migration) merged 30 Nov (`c06d27f`), so the database token is free.
- S9 is briefed and has no go. An empty worktree `stratiqai-v1-s9a` (branch `s9-a-real-numbers`, at `f424dd0`, nothing in it) is kept from the stopped start.

---

## Part 1 · How the waves work

### 1.1 · One main session per wave, streams below it

```
Wave N main session (the coordinator: plans, checks, merges, never builds)
 ├── stream · S9   (one session, its own worktree, its own branch)
 ├── stream · S10
 ├── stream · S11
 ├── stream · S12
 └── stream · S13
```

- **The main session** starts each stream (on Arnav's go), keeps the shared plan files, holds the "tokens" (1.4) and runs the merges. It writes no product code.
- **A stream** is one session for one sprint, in its own worktree. It briefs Arnav first, waits for his go, then builds one chunk at a time. It shows its work and waits before the next chunk, the same way S8's chunks ran.
- **A sprint with nothing to do in a wave has no stream in that wave.**

### 1.2 · Waves are gates, not strict phases

A wave opens when its gate merges. The wave before doesn't have to be fully finished:
- Wave 2 opens when S8 F merges, even while S9's Wave 1 stream is still building.
- A stream that isn't finished carries on into the next wave. The new wave's main session takes it over (its notes come to the new main session).

| Wave | Opens when | Main theme |
|---|---|---|
| 1 | Now (S8 F is building) | Dashboard on real numbers, the AI brain, and planning the rest |
| 2 | S8 F merged (S8 done) | The backends of S10 and S13; the facts from F go on screen |
| 3 | S9 shell, Home, rooms and drill-down merged | The screens of S11, S10 and S13, one at a time |
| 4 | S10 and S11 done | S12 memory; the AI's scenario questions; dismissals |
| 5 | S12 done (apart from the brief) | The morning brief and email; closing S9–S13 |

### 1.3 · Who owns which folders

A folder has **one owner at a time**. Other streams may read or import from it but never edit it. The owner changes from wave to wave, as shown in each wave below.

**Always shared, with fixed rules:**

| File or folder | Rule |
|---|---|
| `master-plan/09-recommended-flow.md`, `master-plan/10-lessons-learned.md`, this guide | **Only the main session edits them.** A stream that hits a mistake writes the lesson under "Lessons to add" on its own sprint page, and the main session copies it into `10` with the next E-number |
| `master-plan/sprints/Sxx-….md` | **Only that sprint's stream edits its own page** (its walk section and "Where it stands") |
| The repo's `docs/plan/` copy | A stream's PR copies **only its own sprint page**. The main session copies `09`, `10` and this guide in its own small PR |
| `docs/decisions/README.md` (the ADR index) | A stream writes its new ADR file. The main session adds the index lines |
| `CHANGELOG.md`, `docs/sprints/PROGRESS.md` | Edited by a stream **only just before its merge**, after it has merged the latest `main` in, one merge at a time (1.5) |
| `pnpm-lock.yaml`, root `package.json`, `packages/config` | **The lockfile token** (1.4) |
| `supabase/migrations`, `supabase/tests/database`, `packages/db/src/database.types.ts` | **The database token** (1.4) |
| `.github/workflows` | **The CI token**, held by one stream at a time |
| `packages/jobs/src/index.ts` (where background jobs are registered) | **The jobs token.** Only the stream that holds it adds a job |

### 1.4 · The tokens (one holder at a time)

Some changes always clash if two streams make them at once. For each one there is a "token": only the holder may make that change. The main session hands it out and takes it back after the holder merges.

| Token | Covers | Why only one |
|---|---|---|
| **Database** | New tables, their tests, the regenerated database types | Every table rewrites the same types file and takes the next test number (the last used is `0017`) |
| **Lockfile** | New libraries or packages, root scripts, the import walls | One lockfile for the whole repo |
| **CI** | The GitHub Actions files | One set of workflows |
| **Jobs** | Registering a new background job | One registration file |

The order of the database token across all waves is **F (if it needs a table) → S10 → S11 → S13 → S12**. #427 (chunk E's cloud migration) holds it now, so the next holder starts after #427 merges.

### 1.5 · Merging, one at a time

1. A stream says it's ready. Its CI is green, and Arnav has said yes to merging.
2. The main session checks that the stream's diff touches only the folders it owns (`git diff --stat origin/main...HEAD`).
3. The stream merges the latest `main` into its branch (a merge commit, never a rebase or force-push: E13, E25, E41), adds its CHANGELOG and PROGRESS lines, and waits for green again.
4. The merge happens.
5. The main session tells every other stream to merge the new `main` in before its next chunk.

### 1.6 · Limits

- **At most three code streams build and test at the same time.** Your laptop ran out of memory with several sessions running tests at once (E37), and you watch every stream. Docs-and-decisions streams are light and don't count.
- **Only one stream runs the app on screen at a time.** Two dev servers clash on the port, and you can only direct one look at a time.
- **Each stream's own outside needs** (keys, accounts, founders) are listed with it below. A stream waiting on one simply doesn't start.

---

## Part 2 · The waves

### Wave 1 · now (beside S8 F)

**Gate:** open now.

**The main session's jobs:**
- start the streams below on Arnav's go;
- hold the tokens (lockfile → S11; database → none, #427 first);
- run merges one at a time;
- keep this guide, `09` and `10` current;
- hand over to Wave 2's main session when S8 F merges.

| Stream | What it builds (blocks) | Owns (edits) | Reads only | Needs from outside | Done when |
|---|---|---|---|---|---|
| **S8 F** (Arnav's own session) | S8.8.1–S8.8.7: track record, evidence counts, a status per result, insight facts, good-news facts, AI and cloud spend, the hire input | `packages/engine`, `packages/db/src/engine-runs`, `packages/mock-run`, `packages/jobs/src/engine` and `functions/engine.ts`, the existing `docs/engine` and `docs/data` files, the answer-key script. The database token if the track record needs a table (after #427) | — | — | F merged; S8 closed on Arnav's "Move to the next sprint" |
| **S9 · Dashboard** (code; frontend) | Chunks A–F: A real numbers in (S9.4.3, S9.1.5, part of S9.5.1); B the shell (S9.1.1–S9.1.4); C Home (S9.2.2–S9.2.4, S9.4.1, the S9.4.2 link); D the rooms (S9.3.1–S9.3.3); E the drill-down (S9.3.4); F quality (S9.5.1–S9.5.5) | `apps/app` (not onboarding), `packages/ui` | The read API, the run contract | Arnav directs the look of B–F | A–F merged. This is Wave 3's gate |
| **S11 · AI brain** (code; backend) | Copy only `packages/ai`, `scripts/ai`, `docs/ai` and its two ADRs from `parked/s11-ai-cfo` onto a new branch from `main` (its engine files and its one `docs/engine` change stay behind). Then S11.1.1–S11.1.4 tools on the read API; S11.2.1–S11.2.5 models, prompt, streaming, answer format, Custom labels; S11.3.1–S11.3.3 number checker; S11.6.1, S11.6.2, S11.6.4 question bank, scoring, the release bar; S11.7.1–S11.7.3 safety; S11.8.3 clarifying question; S11.8.4 "do" requests | `packages/ai`, `scripts/ai`, `docs/ai`, its new ADR files. **The lockfile token** (adding `packages/ai`) | The read API | **An Anthropic API key** | These blocks merged |
| **S10 · Plan** (docs only) | Brief S10 on its page, chunk by chunk; S10.4.3 the assumptions and decisions model (a new file, `docs/engine/assumptions.md`) | Its sprint page, that one new file | Everything | — | Briefed; the model page merged |
| **S12 · Plan** (docs and decisions) | Brief S12 on its page; S12.1.1 the memory types (a new ADR); S12.3.1 the embeddings spike (an experiment outside the repo, then a new ADR); S12.7.3 draft the privacy note (on its page) | Its sprint page, its new ADR files, a scratch folder outside the repo | Everything | None: Arnav chose "Only the free one" (free in-house models, nothing sent to an outside provider; 30 Nov) | Briefed; both ADRs merged |
| **S13 · Plan + email** (docs and one small code area) | Brief S13 on its page; S13.1.5 the check catalogue (a new file, `docs/engine/checks.md`); S13.3.2 and S13.5.4 the morning email template, on made-up example data | Its sprint page, that one new file, `packages/email` | Everything | Arnav directs the email's look | Briefed; the catalogue and the template merged |

**Inside Wave 1, nothing overlaps:**
- S9 and S11 never edit the same folder.
- S10, S12 and S13 add only new files.
- S11 holds the lockfile token alone.
- Nobody adds a table.
- That's three code streams (S8 F, S9, S11). S13's email template is small, so if S9 and S11 are both building, it waits for a quiet moment.

**Also in Wave 1, as a decision only:** S9.6.8, vendor logos (initials by default). The S9 stream asks it as a multiple-choice question.

### Wave 2 · when S8 F merges (S8 is done)

**Gate:** S8 F merged and S8 closed.

**The main session's jobs:**
- give the engine's folders new owners (below);
- run the database token in order S10 → S11 → S13;
- give the jobs token to S13 and the CI token to S11.

**Folders change hands:** `packages/engine` and `packages/jobs/src/engine` go to **S10**. `packages/db/src/engine-runs` and `packages/mock-run` go to **S9**.

| Stream | What it builds (blocks) | Owns (edits) | Needs from outside | Done when |
|---|---|---|---|---|
| **S9 · Dashboard** (continues) | Chunk G: S9.2.1 "since yesterday" (a new read of the run-to-run diff, next to the read API); S9.6.1–S9.6.7 trust line, honest states, insight cards, "just landed", statement table, runway danger line, AI spend panel. Chunk H: S9.5.6 and S9.6.9, the first-look test on real numbers | `apps/app`, `packages/ui`, `packages/db/src/engine-runs`, `packages/mock-run` | **Founders** for the first-look test | G and H done, then S9's demo checked with Arnav |
| **S10 · Scenarios backend** (code) | S10.1.1–S10.1.4 `assumption_sets` and `decision_events`, the change rules, the audit log (**database token, turn 2**); S10.2.1 trial runs (adds the Custom inputs to the engine); S10.2.2 save with a reason → a new saved run; S10.4.2 the read API for decisions; S10.5.1 the test that Custom never changes Base, Best, Worst or the cards; S10.6.3 save Nova's prediction; S10.6.4 hires join the inputs; the backend half of S10.6.6 | `packages/engine`, `packages/jobs/src/engine`, a new `packages/db/src/decisions` | — | These blocks merged |
| **S11 · AI brain** (continues) | S11.5.1–S11.5.3 `conversations` and `messages`, limits and budget, delete a conversation (**database token, turn 3**); S11.6.3 the eval on every PR (**CI token**); S11.8.1, S11.8.2, S11.8.6 the fuller answer, "how sure", the eval on both, using F's facts | `packages/ai`, its new tables, `.github/workflows` | The API key | These blocks merged |
| **S13 · Watch backend** (code) | S13.1.1–S13.1.3 the High, Medium and Low rules (a new folder, `packages/jobs/src/checks`); S13.1.4 checks after every sync and Refresh now (**jobs token**); S13.5.2 good-news items; S13.5.3 customer concentration; S13.2.1–S13.2.2 `action_items` and no duplicates (**database token, turn 4**); S13.3.1 the daily email job (without the brief for now); S13.3.4 no email when nothing is new | `packages/jobs/src/checks`, `packages/jobs/src/functions` (except `engine.ts`), `packages/jobs/src/index.ts`, `packages/email` | **A real sending domain and the team inbox** (left open in S3) before an email reaches a founder | These blocks merged |
| **S12** | No stream. It needs S10 and S11 first | — | — | — |

**The one watch point in Wave 2: `packages/jobs`.**
- S10 owns the run job (`packages/jobs/src/engine`).
- S13 owns the sync chain, the new checks folder and the job registration file.
- If S10 needs a brand-new background job, it waits for S13 to pass it the jobs token.
- S13's rules read saved runs. If S10 changes the engine, S13 builds on what's merged, never on S10's unmerged work.

**Load:** this wave has four code streams, one more than the limit of three. Recommended: start S10 and S13 first (the database turns go S10 → S11 → S13 anyway), keep S9 going, and start S11's Wave 2 blocks when S10's tables have merged.

### Wave 3 · when the S9 shell, Home, rooms and drill-down have merged

**Gate:** S9 chunks A–F merged.

**The main session's jobs:**
- pass ownership of the app's screens from stream to stream, one at a time;
- keep the backend streams from Wave 2 going.

Every screen below sits inside S9's shell: the rail, the top bar, ⌘K and the chart pieces. So **one screen stream at a time owns `apps/app` and `packages/ui`**, in this order:

| Turn | Stream | What it builds (blocks) | Needs first | Done when |
|---|---|---|---|---|
| 1 | **S11 · Chat screens** | S11.4.1 Nova's console and companion, connected; S11.4.2 source chips that open the drill-down; S11.4.3 "Ask about this" wired (finishes S9.4.2); S11.4.4 suggested questions; S11.4.5 thumbs and copy; S11.8.5 the answer card, the clarifying question, the empty state; S11.3.4 checker failures shown in admin | S11's Wave 1 brain; S9's drill-down | Merged; Arnav directed every screen |
| 2 | **S10 · Scenario screens** | S10.3.1–S10.3.4 Base, Best and Worst; the Custom editor; save with a reason; the chart-only rule. S10.4.1 the decisions timeline. S10.6.1 the Decision Lab on real runs. S10.6.5 the hire input. S10.5.2 and the rest of S10.6.6, the end-to-end tests | S10's Wave 2 backend | Merged; Arnav directed every screen |
| 3 | **S13 · Action required screens** | S13.2.3 the Action required page; S13.2.4 the bell in the top bar and the Home preview (replaces S9's "nothing yet"); S13.5.1 action cards; S13.3.3 notification settings | S13's Wave 2 backend | Merged; Arnav directed every screen |

**Can two screen streams run at once?** Only if one stays entirely inside its own page folder (for example, S10 inside `apps/app/src/app/(app)/lab/`) and touches neither the shell nor `packages/ui`. That's possible but easy to break, so the safe default is one at a time.

The backend streams (S10, S11, S13) carry on beside the screen stream when they still have blocks left.

### Wave 4 · when S10 and S11 are done

**Gate:** S10 and S11 merged and checked against their demos.

**The main session's jobs:**
- give the database token to S12 (turn 5);
- split `packages/ai` between S11 and S12 (below).

| Stream | What it builds (blocks) | Owns (edits) | Needs from outside | Done when |
|---|---|---|---|---|
| **S11 · Finishing** | The scenario tools (`get_scenarios`, `get_assumptions`, `get_decisions`) on S10's read API; S11.8.7 "Can I afford two engineers?" | `packages/ai/src/tools` and the eval | — | Merged; S11's demo checked; Arnav's "Move to the next sprint" |
| **S12 · Memory** (code + screens) | S12.1.2–S12.1.3 `memories` with RLS, and S12.3.2 the pgvector index (**database token, turn 5**); S12.2.1 the capture job (**jobs token**); S12.2.2–S12.2.5 "Want me to remember that?", "remember / forget that", decisions become memories, conflicts; S12.3.3–S12.3.5 recall, memories in answers, stale memories; S12.4.1–S12.4.3 the Memory page, edit and forget, memory chips; S12.5.1–S12.5.2 answers that get smarter, the month 1 vs month 6 eval; S12.7.1–S12.7.3 recall, contradiction and staleness tests, the privacy note; S12.8.1–S12.8.4 memory cards, prediction vs outcome, the track-record panel, the "why" copy | A new `packages/ai/src/memory`; the Memory page and chat pieces in `apps/app`; its table | The embeddings provider chosen in Wave 1 | All but S12.6 merged |
| **S13 · Dismissals** | S13.2.5 a dismissal writes a decision event (S10) and a memory (S12) | Its own files in `packages/jobs` and `apps/app` | — | Merged |

**The watch points in Wave 4:**
- **The answer pipeline** (where S12's recall step plugs into Nova's answers) belongs to S11. S12 touches it only after S11's Wave 4 merge.
- S12's screens and S13's dismissal screen both live in `apps/app`, so they go one at a time.
- S13.2.5 needs S12's `memories` table merged first.

### Wave 5 · when S12 is done (apart from the brief)

**Gate:** S12's Wave 4 blocks merged.

**The main session's jobs:**
- the last merges;
- for each of S9–S13, check its "Done when" demo with Arnav and wait for his "Move to the next sprint";
- then brief S14.

| Stream | What it builds (blocks) | Needs first | Done when |
|---|---|---|---|
| **S12 · The morning brief** | S12.6.1 the brief's facts (the run-to-run diff from S9 G, new action items, relevant memories); S12.6.2 the wording, checked by the number checker; S12.6.3 shown on Home ("since yesterday") and in the email | S9 G, S13's items, S12's memories | Merged; S12's demo checked; "Move to the next sprint" |
| **S13 · The email, finished** | S13.3.1 the brief added to the daily email; S13.5.6 "runway moved by a month or more" (from the same run diff) | S12.6 | Merged; S13's demo checked; "Move to the next sprint" |
| **S11 · Last tool** | `get_action_items`, so Nova can talk about action items | S13's items | Merged |

**After Wave 5:**
- S9, S10, S11, S12 and S13 are complete, apart from anything still waiting on the outside items (Part 3).
- Next comes **S14** (hardening), then **S15** (staging and the owner's test), then **S16** (the first real founder).
- S14 also needs **S4** (#402, parked), so S4 has to come back before then.

---

## Part 3 · Outside needs, by wave

| Wave | Need | For | From |
|---|---|---|---|
| 1 | An Anthropic API key | S11 | Arnav |
| 1–3 | Direction on every screen | S9, S13 email, then S11, S10, S13 screens | Arnav |
| 2 | Founders for the first-look test | S9 chunk H | Arnav |
| 2 | A real sending domain and the team inbox | S13's email reaching a founder | Arnav (left open in S3) |
| Any | The signed answer key | Every "matches the answer key" check | The owner (S5) |

---

## Part 4 · The flow

```
WAVE 1  main ─┬─ S8 F (Arnav) ─────────────► merges ─────────────────────────┐
              ├─ S9  A→F (dashboard) ───────────────► merges ───────┐         │
              ├─ S11 brain (needs key)                              │         │
              ├─ S10 plan · S12 plan + spike · S13 plan + email     │         │
                                                                    │         │
WAVE 2  (gate: S8 F) main ─┬─ S9 G, H                               │      ◄──┘
                           ├─ S10 backend   (db turn 2)             │
                           ├─ S11 tables + CI eval (db turn 3)      │
                           └─ S13 backend   (db turn 4, jobs token) │
                                                                    │
WAVE 3  (gate: S9 A–F) main ── one screen stream at a time ◄────────┘
                               S11 chat → S10 screens → S13 page
                                                │
WAVE 4  (gate: S10 + S11 done) main ─┬─ S11 scenario tools
                                     ├─ S12 memory (db turn 5)
                                     └─ S13 dismissals
                                                │
WAVE 5  (gate: S12 done) main ─┬─ S12 morning brief
                               ├─ S13 email + runway-moved item
                               └─ S11 get_action_items
                                                │
                               S9–S13 closed ─► S14 → S15 → S16
```

---

## Part 5 · Rules for every stream (short)

1. **Starts only on Arnav's go**, naming the stream. It briefs him first, then works one chunk at a time.
2. **Its own worktree**, cut from the newest `main` (`stratiqai-v1-s9a`, `stratiqai-v1-s11` and so on).
3. **Edits only what it owns in this wave** (Parts 1.3 and 2). If it needs anything else, it stops and asks the main session.
4. **Tokens** (database, lockfile, CI, jobs) only while it holds them.
5. **Git:**
   - one `git add` per commit, reading `git diff --cached --stat` before each commit (E35, E38);
   - `main` comes in by a merge commit; never amend, rebase or force-push (E13, E25, E41);
   - run the full `pnpm test` before pushing (E34).
6. **After a push,** it watches CI in the background. A red run is compared with `main` first (E27–E29). **It merges only on Arnav's OK**, one merge at a time (1.5).
7. **Writes only its own sprint page.** Lessons go under "Lessons to add" there, for the main session to copy.
8. **Questions to Arnav are multiple choice in everyday words.** A go question is always asked on its own (E42).

---

## Browser tests leave CI from Wave 2 (Arnav, 30 Nov 2026)

**Arnav's words (30 Nov, in the Wave 1 main session):** "remove these browser tests I will do this manually from now on like for wave 2 remove these ... for current work, keep it like what is happening. Let it be for these sprints, but for later Wave 2 sprints, remove these. I will do it manually, step by step. You tell me the steps, and I will do it."

- **Now:** CI stays as it is for the PRs already in flight (#431, #433, #434), browser tests included.
- **From Wave 2:** the "End-to-end tests" step (and its browser install, cache and report steps) comes out of `.github/workflows`. It took about 8 of CI's 16 minutes.
  - This is a CI change, so it needs **the CI token** and Arnav's go, in one small PR of its own.
  - It's the first CI change of Wave 2, before S11's eval step (S11.6.3).
- **Keep the browser test files** (`e2e/*.spec.ts`) in the repo, unchanged, so they can be switched back on. Nobody deletes them. E23 still applies: before changing the shell or routes, read those specs to see what they relied on.
- **What CI stops checking**, and Arnav now checks by hand:
  - sign-in and sign-out;
  - the founder's route guards;
  - teammate invites;
  - lead capture;
  - the founder journey and the app tour;
  - the website's pages, redirects and early-access form;
  - the speed and accessibility checks those specs ran.

  Format, lint, typecheck, unit tests, the secret scan, the database and RLS tests and the build all stay in CI.
- **Every stream, for every chunk, gives Arnav a "Test it yourself" list** when it shows the chunk and again in its PR. Each step is short and numbered, in everyday words: where to go, what to click, and what he should see. Sign-in and other shared flows that the chunk could break are included. Nothing merges until Arnav has run the list and said it's fine; his words are quoted on the sprint page.

---

## Focus: S9, S10, S11 (Arnav, 30 Nov 2026)

**Arnav's words:** "I just need to complete these three sprints as of now" (S9, S10 and S11). Then, multiple choice:
- S12 and S13: **"Finish current piece, then pause (Recommended)"**;
- Nova's action-items tool, which needs S13: **"Done without it (Recommended)"**. S11 counts as done with that tool saying "not available yet";
- who coordinates: **"A fresh coordinator (Recommended)"**. Its prompt is `C:\Users\arnav\Downloads\StratiqAI\WAVE-2-MAIN-PROMPT.md`.

**How the three run side by side:** S9 builds the screens (B to G, then H with founders). S10 builds its backend (database turn 1). S11 builds its backend (the CI eval, then database turn 2 after S10's tables merge). After S9 A–F, the shell passes to S11's chat screens, then to S10's screens, one at a time. That's three code streams, the limit.

---

## S9–S13 board (kept by the Wave 4 coordinator since 3 Dec, session "WAVE-4 main prompt"; before that by "WAVE-3 main prompt" and "WAVE-2 main prompt")

### Wave 4 (from 3 Dec 2026)

**Taken over 3 Dec 2026** by the Wave 4 coordinator, on Arnav's word (he opened it with `WAVE-4-MAIN-PROMPT.md`). The Wave 3 coordinator (`local_f0d05bb5-…`) is retired. It and the six Wave 3 sessions (w3-s11-chat, w3-s10-screens, w3-s11-tools, w3-sandbox-run, w3-s9-phone-fix, sync coverage) were told their notes now come here and that they have nothing left to build.

**Checked again at take-over (not copied from the hand-over):**
- `main` is `dad61e2` (Merge #467); its CI is green (run 46995327061).
- Open PRs: only #402 (S4, parked) and #450 (draft, Nova usage dashboard, parked). Both left alone.
- Cloud migrations: 24, ending at `20261202143425_nova_review_server_only`, the same as `main`. Newest pgTAP file on `main`: `0021_nova_review`; next is **`0022`**.
- Tokens (database, jobs, lockfile, CI): all free. Merge queue: empty.
- Nothing listens on 3000 or 3002: the `stratiqai-v1-w3demo` demo server is already gone. The worktree is kept (detached at `dad61e2`).
- S13 chunk B (the email's design) **never started**: `packages/email` on `main` holds only the sign-in, invite and lead templates.
- ADR index lines for ADR-0090, 0091 and 0095 are already in `docs/decisions/README.md` on `main`; nothing to add.
- Free memory at take-over: about 2.8 GB RAM, 1.6 GB commit.

**Wave 4 so far:** nothing started. No stream, worktree or branch exists for Wave 4. Each stream starts only on Arnav's go in this session, asked on its own.

| Stream | Blocks | Session | Branch / worktree | Now | Tokens | PR |
|---|---|---|---|---|---|---|
| S13 · Watch (B, C, D, E) | S13.3.2, S13.5.4; S13.1.1–S13.1.3, S13.5.2, S13.5.3; S13.2.1, S13.2.2, S13.1.4; S13.3.1 (no brief), S13.3.4 | — | — | Not started | — | — |
| S12 · Memory (pieces 3, 4; A, B, C, E) | S12.3.1; S12.7.3 draft; S12.1.2, S12.1.3, S12.3.2, S12.1.1 page; S12.2.1, S12.2.3–S12.2.5; S12.3.3–S12.3.5, S12.7.1, S12.7.2; S12.8.2, S12.5.1, S12.5.2, S12.8.3 | — | — | Not started | — | — |
| Screens, one at a time | S13 F; S12 D | — | — | Not started | — | — |
| S13 · Dismissals (G) | S13.2.5 | — | — | After S13 F and S12 A merge | — | — |

**Arnav's words in the Wave 4 coordinator session (3 Dec, multiple choice):**
- the two backends: **"Side by side (Recommended)"**. S13 and S12 build at once as two code streams, each on its own go; the coordinator watches free memory and staggers installs (E47, E78);
- S4's return: **"After Wave 5 (Recommended)"**. #402 stays parked through Wave 4;
- S10's save hand check on Sandbox Co: **"When I sign in later (Recommended)"**. It runs once he says he has signed in as Sandbox Co's owner.

### Wave 3 (from 2 Dec 2026)

**Taken over 2 Dec 2026** by the Wave 3 coordinator, [WAVE-3 main prompt](#local_f0d05bb5-7b77-4ca4-a716-2ad829023a1f) (`local_f0d05bb5-7b77-4ca4-a716-2ad829023a1f`), on Arnav's word (he opened it with `WAVE-3-MAIN-PROMPT.md`). The Wave 2 coordinator is retired. The three Wave 2 streams (w2-s9-fgh, w2-s10, w2-s11) were told their notes now come here; none was asked to start anything.

**Checked again at take-over (not copied from the hand-over):**
- `main` is `03acfae` (Merge #455); its CI is green (run 46747695845, 3m16s).
- Open PRs: only #402 (S4, parked) and #450 (draft, the Nova usage dashboard). Both left alone.
- Newest database test on `main`: `0020_nova_conversations`; next is `0021`. Newest migration: `20261130162519_nova_conversations`.
- Merge queue: empty. Tokens (database, CI, lockfile, jobs): all free.
- The main checkout sits on `s7-g-payout-links` and is not touched. 28 stream worktrees are kept.

**Wave 3 so far:** nothing started. No stream, worktree or branch exists for Wave 3. Each stream starts only on Arnav's go in the coordinator session, asked on its own.

| Turn | Stream | Session | Branch / worktree | Now | Tokens | PR | Waiting on Arnav |
|---|---|---|---|---|---|---|---|
| 1 | **w3-s11-chat** · Nova's chat screens (S11.4.1–S11.4.5, S11.8.5, S11.3.4) | [w3-s11-chat](#local_8bc818f1-38c3-4d10-83b4-86430f48a72a) (`local_8bc818f1-38c3-4d10-83b4-86430f48a72a`) | from `stratiqai-v1-s11g` / `s11-g-<slug>`, one per chunk, cut from green `main` | Started 2 Dec on Arnav's "Yes, start it now" (opens the stream only). Briefing him first; each chunk needs its own go in its session. Owns `apps/app` (not onboarding) and `packages/ui` this turn; port 3000 holder | none (database token returned at J's merge) | G [#457](https://github.com/ARNAV2684/StratiqAI/pull/457) `e51a6cd` · H [#458](https://github.com/ARNAV2684/StratiqAI/pull/458) `6c9a0c5` · I [#459](https://github.com/ARNAV2684/StratiqAI/pull/459) `d62d1c0` · J [#460](https://github.com/ARNAV2684/StratiqAI/pull/460) `b02642b` (all merged 2 Dec) | **Turn done.** S11's demo check (step 10 sales staff, Hide numbers question) |
| 2b | **w3-s11-tools** · Nova's scenario tools (backend only) | [w3-s11-tools](#local_ea4d1ffd-3408-44c8-bc06-7c7f81168682) (`local_ea4d1ffd-3408-44c8-bc06-7c7f81168682`) | its own worktrees from `stratiqai-v1`, cut from green `main` | Started 2 Dec beside S10's screens on Arnav's "Go alongside STEN screens now". Owns `packages/ai` and `docs/ai`; not port 3000. **Done:** K merged as `a57c1da` (#462), L as `fe00864` (#465, 3 Dec) | none | — | Nothing; standing by |
| 2 | **w3-s10-screens** · the scenario screens (chunks E, F, G) | [w3-s10-screens](#local_cf6b9026-1502-4f3f-b955-c0f8a5881039) (`local_cf6b9026-1502-4f3f-b955-c0f8a5881039`) | its own worktrees from `stratiqai-v1`, one per chunk, cut from green `main` | Started 2 Dec on Arnav's go (below), after #460 merged and `main`'s CI went green. Briefing him first; each chunk needs its own go in its session. Owns `apps/app` (not onboarding) and `packages/ui`; port 3000 holder | none | E [#461](https://github.com/ARNAV2684/StratiqAI/pull/461) + F [#463](https://github.com/ARNAV2684/StratiqAI/pull/463) merged together as `116c23a` (2 Dec) | Chunk G's go, in its session |
| — | S9 · the "Done when" demo | [w2-s9-fgh](#local_8df9d072-9ebc-402f-bc00-8174b13dd081) (stopped) | — | Wave 2 work merged | — | — | The demo, then "Move to the next sprint"; the founder first-look sessions are his |

**Arnav's words in the Wave 3 coordinator session (2 Dec, multiple choice):**
- the Nova usage page (#450): **"Keep it parked (Recommended)"**. It stays a draft, untouched; the chat stream doesn't build on it or fold it in. Decided again after S9–S11 close;
- the screen order: **"One at a time (Recommended)"**. Chat first, then scenarios; S10's screens start only after S11's chat screens merge;
- S9's demo: **"After founder sessions (Recommended)"**. One walk of all six points once he has run the first-look sessions; it doesn't block Wave 3;
- the go for turn 1, asked on its own (the question said yes starts a new session that builds; no option marked recommended): **"Yes, start it now"**. Started [w3-s11-chat](#local_8bc818f1-38c3-4d10-83b4-86430f48a72a), fresh, no shared worktree. Its brief: the seven blocks; owns `apps/app` and `packages/ui`; `packages/ai` and the read APIs read-only (edits by file call); `pieces.tsx` only on a file call (E43); #450 untouched; no table without the database token; no paid model call without Arnav's yes.

- the coordinator's housekeeping PR, asked on its own: **"Yes, do it now"**. Built in the coordinator's idle worktree `stratiqai-v1-s8close` on a new branch `w3-housekeeping`, cut from `03acfae`: lessons E49–E66 into `10`; the ADR index regenerated (ADR-0095 added; 0090 and 0091 were already there); `09`, `10` and this guide copied into `docs/plan/` with `mirrorPlan` (those three only); CHANGELOG and PROGRESS lines. [#456](https://github.com/ARNAV2684/StratiqAI/pull/456), head `816fe4a`. Merges only on his yes, one at a time.

**w3-s11-chat, 2 Dec (in its session, multiple choice):** split **"Four pieces (Recommended)"**: G S11.4.1 · H S11.8.5 + S11.4.4 · I S11.4.2 + S11.4.3 · J S11.4.5 + S11.3.4. Real-Claude eval: **"One real run, later (Recommended)"** (not a yes to spend; the stand-in stays). Go, asked on its own: **"Yes, start piece G now"** (chunk G only). Worktree `stratiqai-v1-s11g`, branch `s11-g-real-answers`, cut from `03acfae`.

**Lockfile token → w3-s11-chat (2 Dec), until chunk G merges:** only `"@stratiq/ai": "workspace:*"` in `apps/app/package.json` and its importer entry in `pnpm-lock.yaml`; no outside package changes. An import-wall change for it is covered too, told to the coordinator first.

**File calls (coordinator, 2 Dec, chunk G):** `apps/app/next.config.ts`, one line (`'@stratiq/ai'` in `transpilePackages`); a `/ask` redirect needs a second ask. **Second call (2 Dec):** Arnav chose the full chat page as **"\"Ask Nova\" in the side menu"** (`(app)/ask/page.tsx`), so the old redirect `'/ask' → '/command?ask=1'` line is removed (one line, nothing else); `/ask` must be in the signed-in guard, with a test step; `?ask=1` keeps opening the drawer. The lockfile change came out as the `@stratiq/ai` importer entry only (+3 lines); no wall rule changed. `e2e/app-tour.spec.ts` lines 37–46, kept true to the real answer (E23), nothing deleted or switched off. All three files are also in parked #450; whoever revives #450 merges this in.

**More file calls (coordinator, 2 Dec, chunk G):** `.env.example`, one empty line `NOVA_LIVE_MODEL=` with its comment (anything but `1` = the free stand-in, tested; not a yes to spend). `docs/design/first-look-test.md` (S9's), step 9 and its tick-sheet row only, to: Ask Nova "How long will our money last?": the answer comes with Nova's steps, "November 2027", the figures as tiles and "Practice mode: a simpler answer, same checked numbers."; no "Demo answer" chip.

**Follow-ups for S11's backend turn (the scenario-tools stream, after the chat screens), raised by w3-s11-chat 2 Dec:**
- `packages/ai`: the stand-in's "don't know" line says Nova can answer "what changed", yet "What changed last month?" gets "I don't have that yet"; it explains a change only when the question names Gross Burn.
- The per-person minute and day limits aren't atomic across servers. Until a database function lands (database token, a migration), the app holds one question per person per server in memory.
- The chat route doesn't check that onboarding is finished, and a practice-company member would get real Claude once live is switched on. Both are moot while live is off.

**#456 merged** 2 Dec as `275adb7` by the coordinator, pinned to `816fe4a` (PR CI green, run 46860835661; six docs files, diff checked; Arnav, asked on its own: **"Yes, merge it"**). `main`'s CI on `275adb7` green (run 46861673911); w3-s11-chat told to take it in before pushing.

**[#457](https://github.com/ARNAV2684/StratiqAI/pull/457) · S11 chunk G (S11.4.1, Nova's real answers), opened 2 Dec**, branch `s11-g-real-answers`, head `24c262e`, contains `main` `275adb7`. Diff checked by the coordinator: 48 files. Everything is in `apps/app`, `docs/ai`, S11's page copy, CHANGELOG and PROGRESS, apart from the granted file calls (`.env.example` one line; `e2e/app-tour.spec.ts`, the Ask Nova test kept true; `docs/design/first-look-test.md` step 9 and its row, plus a tab G line for the practice tour; `apps/app/next.config.ts` the two lines; `apps/app/package.json` and `pnpm-lock.yaml` the `@stratiq/ai` link only, +3 lines). No onboarding file, no `pieces.tsx`, no `packages/ai`, no migration. Waits for its CI, Arnav's run of its list (or "You run it") and his merge yes, in its session.

#457's CI green on `24c262e` (run 46869585568, 4m28s). **Arnav, in the coordinator session (2 Dec): "you run it and merge if everything is fine".** w3-s11-chat runs the list on `24c262e`; the coordinator merges pinned to that head if every step passes.

**Run on `24c262e`:** steps 3, 12 and 14 failed (the figure rows opened under the drawer; `/ask` showed the "still reading" wall for a company with no saved run; delete showed nothing for about 3 s). The stream fixed them in `0b93af2`, along with the hero button and the muted voice, on Arnav's choices quoted on S11's page. It pushed before telling the coordinator (E67). One paid voice line slipped through: 32 characters to ElevenLabs (E68). The coordinator checked `0b93af2`: 13 files, all in `apps/app` or the PR's granted files; the S11 page copy matches its source. A clean re-run on a freshly started dev server was asked for before the merge.

**For S10's screen turn:** the Decision Lab (`lab/decision-lab.tsx:391`) also asks the hire question, which Nova can't answer yet.

**Clean re-run on `0b93af2`** (fresh dev server, stand-in only): 19 of 19 pass, and no paid voice call. The one step left to Arnav is 17's sign-out-then-sign-in round trip. CI run 46874450621 green.

**#457 merged (2 Dec)** pinned to `0b93af2`, as `e51a6cd`. `main`'s CI green (run 46875960973, success on `e51a6cd`). **Lockfile token: free** (returned by w3-s11-chat at chunk G's merge).

**Chunk H (branch `s11-h-answer-card`, from `e51a6cd`, on Arnav's "Yes, start piece H now") · file calls granted (2 Dec):**
1. **`packages/ai/src/pipeline/fuller.ts`** `evidenceFrom` + `fuller.test.ts`: a forecast headline reads "Built from N QuickBooks rows."; past answers keep "Checked against …". Arnav: "\"Built from 403 QuickBooks rows.\" (Recommended)". Also granted: `docs/ai/pipeline.md`'s `evidence` row. Conditions: no other `packages/ai` edit; `packages/ai` tests and the question-bank eval run on the stand-in only.
2. **`packages/ui/src/nova/format.ts`** `monthsX100`: every page writes runway as saved, two decimals rounded down, trailing zeros dropped ("9.79 months"), per ADR-0042 and the checker. Arnav: "Pages say 9.79, like Nova (Recommended)". Conditions: no edit to `pieces.tsx` (#402's file) or `packages/engine`; a full search of `e2e/`, `docs/design/`, `docs/ai/` and `apps/web` first; a CHANGELOG line; a "Test it yourself" step comparing the three places that show runway.
- **For S10's screen turn and S9's demo:** after H merges, runway reads "9.79 months" on every page, the Decision Lab included (it was "9.8").

**S10's screens, the go (2 Dec, coordinator session):** asked "Start S10's scenario screens now?", Arnav wrote: "After the chat PJ completes and you merge it, start S10 in the new session. The work of S10". The coordinator starts the S10 screens stream (chunks E, F, G) in a new session once #J merges and `main`'s CI is green. The stream briefs him first, and each chunk needs his go in its session.

**S10's screens (2 Dec):** Arnav asked "what about S10 work of wave 3", then chose (multiple choice) "After the chat's last two pieces (Recommended)". S10's screen chunks E, F and G start once the chat's pieces I and J merge, on his own go in this session. S11's scenario tools (backend only) may run beside them.

**#458 (chunk H) opened 2 Dec** on Arnav's "Yes, open the PR", head `4c0503a`, from `e51a6cd`. The coordinator's diff check: 16 files, all in the stream's folders or the granted files. `packages/ai`: 208/208; eval 66/66 on the stand-in. A PROGRESS line is still to add. A value like 1250 reads "12.50 months" (Nova's own formatter), not "12.5".

CI run 46881102255 green on `4c0503a`. On Arnav's "You run it" (in the stream's session), the stream ran the 15-step list on `4c0503a`: 15 of 15 pass, stand-in only, voice off, nothing spent. Two docs-only commits (`83b0851` PROGRESS line, `0e6f835` S11 page copy) were OK'd to push; the list run stands for them.

**Arnav, in the coordinator session (2 Dec), on #458: "Yes, merge it then"**: merge once the final checks pass and the only changes since `4c0503a` are the two progress notes; anything else, ask again.

Pushed head `0e6f835`: the diff from `4c0503a` is only the PROGRESS line and S11's page copy (which matches its source). CI run 46882594414 green.

**#458 merged (2 Dec)** pinned to `0e6f835`, as `6c9a0c5`. `main`'s CI green (run 46883324946, success on `6c9a0c5`).

**Arnav, in w3-s11-chat's session (2 Dec), as the stream reports:** "You go with all recommended options and build. If there is no recomended then ask me if it needs for this sprint". It covers chunks I and J's choices and builds. Merges, the database token, and any cloud apply stay separate.

**#459 (chunk I: S11.4.2 source chip, S11.4.3 "Ask about this" carries its number)** opened 2 Dec, head `d74afd0`, from `6c9a0c5`. Coordinator's diff check: 17 files, all in `apps/app`, `docs/ai/wiring.md`, CHANGELOG, PROGRESS and S11's page copy (which matches its source). No database, library or `packages/ai` change. The stream runs its list itself on a fresh server.
- `drill.tsx` now exports `useDrillOpen()`.
- **For Nova's next backend turn:** the rows drawer offers "Ask Nova about this" only for numbers the stand-in answers first. Not yet offered for: Income, Expenses, COGS, one vendor, one customer or plan, MRR's moves, the cash-out month, single forecast months.
- **Chunk J** (S11.4.5 feedback, S11.3.4 blocked answers in admin) may need a table: the database token (pgTAP `0021`) is asked of the coordinator before any migration, and Arnav's cloud-apply yes separately.

**Arnav, in the coordinator session (2 Dec), on #459: "Yes, merge it then"**: merge once every list step passes on a fresh server, CI is green and the head is unchanged; otherwise ask again.

**Database token → w3-s11-chat (2 Dec), chunk J,** until J's cloud apply and its rename + runbook-row PR merge. The cloud project was checked first: its migrations match `main` up to `20261130162519_nova_conversations`. Plan: one migration with two tables, on Arnav's earlier choices ("Only with break-glass" for staff; chats kept 12 months):
- `nova_answer_feedback`: thumbs and a note of 500 characters or fewer, one row per answer;
- `nova_checker_failures`: `CheckerFailureRecord`s, server-written, purged with the chat or after 12 months via `purge_nova_data`.
- **Granted:** the migration, `0021_nova_review.test.sql`, a new `packages/db/src/nova-review/` with its `index.ts` export, `database.types.ts` for the two tables, and append-only Globex rows in `0011`.
- **Admin list:** a new folder under `admin/(console)/` only; tell the coordinator before editing any existing admin file (#402 edits `clients/`).
- **Follow-up answers (2 Dec):** J's branch `s11-j-review` (cut from I's tip `d74afd0`) takes `d62d1c0` by a merge commit. There's no `purge_nova_data_at` change: both tables cascade from their chat, and 0021 proves the existing purge empties them. One "Nova review" nav link line is granted in `admin/(console)/layout.tsx` (not touched by #402); the page lives in `admin/(console)/nova-review/`.
- **Before J's push (2 Dec):** `s11-j-review` took `d62d1c0` by merge commit `831bc27`. Migration `20261202150000_nova_review.sql`. File call granted: one section in `docs/data/dictionary.md` (before "Stored raw only"); neither it nor the admin layout is in an open PR.
- **Conditions:** J is cut after #459 merges; `purge_nova_data_at` changes by `create or replace` with every 0020 purge test and `throws_ok` checked (E65); RLS tests for each role; no `packages/ai`, `conversations` or #450 file touched; the cloud apply needs Arnav's own yes.

#459: CI run 46894251366 green on `d74afd0`. The list was run by the stream on a fresh server (practice tour, nothing spent): steps 1–9 pass. Step 10 (the "refreshed" line) needs two saved runs, which no company has yet, so it's covered by its tests only; it's left for Arnav once a second run exists. **#459 merged (2 Dec)** pinned to `d74afd0`, as `d62d1c0`. `main`'s CI green (run 46895024077, success on `d62d1c0`). The list results reach the plan copy with chunk J's PR.

**#460 (chunk J: S11.4.5 feedback, S11.3.4 blocked answers in admin)** opened 2 Dec, head `6e0ac17`. Coordinator's diff check: 33 files, all in the stream's folders or the granted files. `database.types.ts`, `0011` and the admin layout are additions only. The migration `20261202150000_nova_review.sql` enables RLS on both tables, revokes the defaults, gives the server column-limited writes, lets only the asker or a break-glass read the words, and gives the summary functions to admin and support staff only. The list run found "Copy answer" saying copied when the clipboard refused; the fix `6bfa30c` was OK'd to push. Order: list → CI → Arnav's merge yes → merge → Arnav's cloud-apply yes (asked on its own) → the stream applies it and opens the rename + runbook PR → database token back.

#460 head `b801c95` (the copy fix + the list notes; diff from `6e0ac17` checked), CI run 46899914657 green. Steps 7–10 need the tables in the cloud, so the order changed: **Arnav, in the coordinator session (2 Dec), asked on its own: "Yes, add them now (Recommended)"**. The stream applies `20261202150000_nova_review.sql` before the merge, then puts the rename and the runbook row on #460 itself and runs steps 7–10.

Steps 1–6 pass on a fresh server. Steps 7–10 need Arnav's own sign-ins (a member's thumb and note; the admin and support link and list; the note under break-glass; sales staff sent back), so they're his once the apply is done.

**Open for S11's demo check:** with Hide numbers on, a month and year in an answer's words ("November 2027") stays readable while the tiles blur. Is that intended?

**Cloud apply refused (2 Dec):** the stream's permission check wouldn't take Arnav's yes relayed from the coordinator session, so nothing changed in the cloud (still 22 migrations, ending at `20261130162519`). The stream asks Arnav directly in its own session. The coordinator doesn't apply it instead.

**Applied (2 Dec)** on Arnav's yes in the stream's own session ("Yes, add them now (Recommended)"). The cloud's version is `20261202141937 nova_review` (23 migrations), with RLS on both tables. The advisors then showed **2 new WARNs** (`authenticated_security_definer_function_executable` on `nova_review_blocked` and `nova_review_feedback`), against `advisor_fixes`' rule. Nothing leaked: the bodies return rows only to staff, and the tables are empty. Lesson E69.
- **The fix, granted under the J token:** one more migration, `nova_review_server_only`: both functions take the acting staff id, are service_role-only, and are called by the admin page after `requireStaff`; plus a `(conversation_id, company_id)` index. The applied file is renamed to `20261202141937_nova_review.sql`, contents unchanged. Runbook rows for both applies.
- **Order:** the stream tells the coordinator before the push → diff check → CI → Arnav's second apply yes in the stream's session → advisors re-run (no new WARN) → his steps 7–10 → his merge yes here.

**Arnav's steps 7–10 (after the fix is applied), in plain words:**
7. As a founder in a company with numbers, ask "How long is my runway?", thumbs down, write a note, Send ("Thanks, saved."). Reload, reopen the chat: the thumb is still pressed.
8. As admin or support staff, "Nova review" shows in the top menu. Under "Founders' feedback" a row shows with "Didn't help" and "Words hidden: open break-glass…".
9. "Open the client", open break-glass, go back: the note shows.
10. As sales staff, /admin/nova-review sends you back.
The stand-in answers (live switch off), so nothing is charged. "Blocked drafts" will likely be empty; that list is covered by its tests.

**Advisor fix checked (2 Dec)** before its push, head `e2a67a6`:
- the rename to `20261202141937_nova_review.sql` is exact;
- `20261202160000_nova_review_server_only.sql`: both functions take `p_staff_user_id`, check active admin or support staff and that person's own break-glass, and are service_role-only; the composite index replaces the single one;
- the page takes the id from `requireStaff`'s session only;
- 0021 is plan(40). OK'd to push.

**Second apply (2 Dec):** CI run 46902996392 green on `e2a67a6` (pgTAP 371, 0021 ok). Arnav, in the stream's session: "Yes, apply it now (Recommended)". `nova_review_server_only` is in the cloud as `20261202143425`.
- Checked in the cloud: both functions are service_role-only (authenticated and anon false), definer with an empty search_path; the chat-only index is gone.
- The advisors are back to the baseline: the two WARNs are gone and the `nova_checker_failures` FK note is gone.
- `5c46d80` (exact rename) + `2cb7bfc` (runbook row 2, S11 note) were checked and OK'd to push.

CI run 46904475158 green on `2cb7bfc63334f72f2207266e4971dd7e5b15095c`.

**#460 merged (2 Dec, 17:05 UTC)** as `b02642b`, by Arnav in w3-s11-chat's session: "If everything is done and working properly, merge it and start W3S10 in the new session". Its second parent is the tested head `2cb7bfc`. The stream ran steps 7–9 in the browser with Arnav's own sign-in, on saved stand-in answers; nothing was spent.
- 7: the thumb and note survived a reload.
- 8: "Words hidden…" showed.
- 9: a 15-minute break-glass on Sandbox Co showed the note.
- Step 10 (sales staff sent back) wasn't run because there's no sales staff account. It's covered by the code and pgTAP; it's for S11's demo check.
- Left in the cloud: 1 test feedback row and that break-glass entry.
- **For #402:** it now merges after J, so it must regenerate `database.types.ts`.

**Database token: free** (J's stream makes no more cloud writes). **Merge queue: empty.** `main`'s CI green on `b02642b` (run 46931386903).

**S10's screens started (2 Dec)**, on Arnav's go above, in [w3-s10-screens](#local_cf6b9026-1502-4f3f-b955-c0f8a5881039), fresh. Its brief:
- chunks E, F and G; it briefs Arnav first, and each chunk needs his go in its session;
- it owns `apps/app` and `packages/ui`; everything else is by file call;
- the database token is asked of the coordinator first;
- he settles the editor's limits and how the Decision Lab's hire question reads until Nova's scenario tools exist;
- runway reads "9.79".

**S11's scenario tools (2 Dec):** asked on its own whether to start, Arnav wrote: "The better option, I think, would be building the S11's last piece after the S10 screens, or can we do it in parallel?". Asked again with both options, he chose: **"Go alongside STEN screens now"** (STEN = S10). Started [w3-s11-tools](#local_ea4d1ffd-3408-44c8-bc06-7c7f81168682) (`local_ea4d1ffd-3408-44c8-bc06-7c7f81168682`), fresh.
- It builds `get_scenarios`, `get_assumptions`, `get_decisions` and S11.8.7.
- It owns `packages/ai` and `docs/ai`; everything else is by file call. It never touches `apps/app` or `packages/ui`.
- It uses a dev port other than 3000.
- It briefs Arnav first. The follow-ups above are offered to him as choices.

**w3-s11-tools: Arnav's choices (2 Dec, in its session, as the stream reports; full record on S11's page, "turn 2b"):**
- two pieces:
  - **K**: `get_scenarios`, `get_assumptions`, `get_decisions` on real numbers, plus the stand-in's "what changed" fix;
  - **L**: S11.8.7, the hire question;
- hire answers: **"Nova tries it, nothing saved"**. It's a `trialRun` on the saved numbers, labelled Custom; the founder types the cost per person once; the start month defaults to next month and is said in the answer;
- the rows drawer's eight kinds: "Later, after S11";
- the non-atomic limits and the route's onboarding and practice-member checks: "Before real Claude goes live".

**Go for K:** "Yes, start piece K now" (K only). Worktree `stratiqai-v1-s11k`, branch `s11-k-scenario-tools`, from `b02642b`.

**Design:** a read-only `whatIfs` helper is injected by the chat route, like `syncStatus`. The import wall is unchanged, and `packages/ai` adds no import.

**File call pending:** a few lines in `apps/app/src/app/api/nova/ask/route.ts` (w3-s10-screens' area). It's granted once the exact lines come in and w3-s10-screens confirms it isn't editing that file. w3-s10-screens was asked to leave the file alone meanwhile. **w3-s10-screens confirmed (2 Dec) that none of E, F or G edits it, so it's granted to w3-s11-tools** for the helper lines on both paths only; the lines go to the coordinator before the commit.

**w3-s10-screens (2 Dec), as it reports:**
- Chunk E is built, uncommitted, in `stratiqai-v1-s10e`, branch `s10-e-scenarios-page`. It touches:
  - `apps/app/(app)/lab/*`;
  - new `lib/what-if/trial.ts` with its test;
  - new `api/what-if/trial/route.ts`;
  - one line in `pages-on-real-run.test.tsx`;
  - the hire step in `e2e/app-tour.spec.ts` (a number box; nothing deleted).
- Arnav's choices:
  - the limits: **"Keep these limits (Recommended)"**;
  - the Decision Lab's ask button: **"Hide it until Nova can answer"**. E removes it. Putting it back is w3-s10-screens' job after L lands, not w3-s11-tools'.
- **File call granted to w3-s10-screens:** the `WHAT_IF_LIMITS` comment in `packages/db/src/decisions/rules.ts` and the limits wording in `docs/engine/assumptions.md`, from "proposed" to decided. Wording only, on E's or F's PR.

**Chunk E's scope checked (2 Dec)** at `524fbd4`, on `main` `b02642b`. Arnav, after seeing it on the practice tour: "Looks good as is".
- 15 files: `lab/*` (new `case-lines.ts`, `use-trial.ts`, `what-if-editor.tsx`), `lib/what-if/trial.ts` with its test, `api/what-if/trial/route.ts`, one line in `pages-on-real-run.test.tsx`, the e2e hire step, CHANGELOG, PROGRESS, and S10's page plus its new test-it-yourself page in `docs/plan` (both equal their sources).
- The granted `rules.ts` and `assumptions.md` changes are wording only.
- OK'd; the stream asks Arnav for the push and PR yes in its session.

**#461 (chunk E) opened 2 Dec** on Arnav's "Yes, push and open it" (in the stream's session), head `524fbd4`, on `main` `b02642b`. Its Test it yourself list is in the PR body.

**w3-s11-tools piece K (2 Dec):**
- Built and green locally: 221 ai tests, eval 68/68, the app's Nova tests 107/107. Not committed; being shown to Arnav.
- The route lines are `whatIfs: decisionReads(userDb)` on the member reader only; the practice paths are unchanged.
- The coordinator asked that they ride on K's own PR under the existing `route.ts` grant, so K isn't merged unwired.
- **Granted (2 Dec):** exactly the `decisionReads` import and `whatIfs: decisionReads(userDb),` on the member path's non-practice reader. K's API is `engineRunReader({ …, whatIfs?: WhatIfReads })`, and a contract test checks that `decisionReads` fits it.
- The practice paths keep "not available yet" unless Arnav chooses "You haven't saved a what-if yet" in the stream's session. **He chose "Nothing saved yet (Recommended)".** `packages/ai` exports `NO_SAVED_WHAT_IFS`, and both practice readers pass it. The coordinator checked the `route.ts` diff (imports, two practice readers, member reader); it's within the grant. A CHANGELOG line has been added. The commit waits for his yes.

**GitHub outage (2 Dec, from 17:27 UTC):** #461 got no CI run at all. githubstatus.com showed "Partial System Outage", with Actions at major outage and an "Incident with Webhooks and Actions" under investigation. Both streams were told not to push to re-trigger it (E48). The coordinator is watching for the run.

**Piece K committed (2 Dec)** on Arnav's "Yes, commit it": `cbfe06a` (code and `route.ts`, 20 files) and `9089a05` (docs, 6 files), on `b02642b`. The coordinator checked the scope: 26 files, everything outside `packages/ai` and `docs/ai` is CHANGELOG, PROGRESS, the granted `route.ts` and the S11 page copy (equal to its source). OK'd. The push and PR wait for his yes in the stream's session.

**w3-s10-screens chunk F (2 Dec): go given.**
- Arnav's choices in its session: the reason is 3–500 characters; a save that changes nothing is refused; the history goes at the top of the Memory page; the save box is greyed for members and viewers; versions and compare live on the what-if page.
- **Go:** "Yes, start chunk F now". Stacked on E in `stratiqai-v1-s10f` / `s10-f-save-and-history`, cut from `524fbd4`. No database or lockfile change.
- **File calls granted:**
  - two export lines in `packages/jobs/src/index.ts` (`saveWhatIf`, `SaveWhatIfOutcome`, `saveWhatIfDeps`);
  - wording only in `rules.ts`, `assumptions.md` and `save-what-if.ts`'s header (the reason length and the unchanged refusal, now decided).
- **Condition:** `POST /api/what-if/save` takes the actor from the server session only, with a test.

**#462 (piece K) opened 2 Dec** on Arnav's "Yes, push and open it (Recommended)" (in the stream's session), head `9089a05`, on `b02642b`. CI has no run yet (the outage). Piece L waits for its own go.

**Arnav on #462, in w3-s11-tools' session (relayed):** "Merge once the CI is green", pinned to `9089a05`. The coordinator confirms it here before merging. If #461 merges first, #462 takes `main` in and its pin moves to the new tested head.

**Chunk F's scope checked (2 Dec)** at `3575b95`, stacked on E's `524fbd4`: 22 files of its own.
- Outside `apps/app` and `docs`, only the granted `jobs/index.ts` (two exports), `save-what-if.ts` and `rules.ts` (comments only).
- The save door takes the person and company from the session only, is `server-only`, and is tested.
- OK'd. The stream shows Arnav F running (port 3002; E's server on 3000 stays for his demo), then asks for the push and PR yes. The PR is based on `main` and includes E's commits until #461 merges.

**#463 (chunk F) opened 2 Dec** against `main`, head `4e83b3d`, on Arnav's "Looks good as is" then "Yes, push and open it" (in the stream's session). It includes E's commits until #461 merges.
- Since the scope check, one docs commit: `4e83b3d`, 2 lines in S10's page copy.
- w3-s10-screens added lesson **E70** to `10` (E38 broken a third time: a chained stage, stat and commit). The coordinator mirrors `10`.
- CI has no run yet (the outage).

**CI back in part (2 Dec, 18:20 UTC):** #463 got run 46938825183, which passed on `4e83b3d` (E's and F's code together). #461 and #462 still had no run at 18:37, so their streams were asked to close and reopen them once (no code, no push).

**Arnav, in the coordinator session (2 Dec): "merge whichever is green".**
- **#463 merged** as `116c23a`, pinned to `4e83b3d`. PR CI run 46938825183 was green on E's and F's code together; `main` `b02642b` was in the branch; the scope (31 files) was checked.
- **#461 shows as merged with it**, since its commits came in with #463. Its own run 46942739966 failed after 35 s at the gitleaks image pull (`ghcr.io … EOF`, docker exit 125): E45 infra, before any test ran. The same code passed every step in #463's run.
- `main`'s CI on `116c23a` is being watched.
- **#462** takes `116c23a` in by a merge commit after `main` is green, tells the coordinator before the push, then CI runs on the new head. His same words cover its merge once that's green.

**#462 merged (2 Dec)** as `a57c1da`, pinned to `461b701` (`9089a05` plus a merge commit of `116c23a`; same 26 files; checked). PR run 46947218426 passed on `461b701`. On Arnav's "merge whichever is green".
- `main`'s run on `116c23a` did come, late: run 46946770946 passed (read after #462's merge; at merge time it wasn't listed yet).
- **`main`'s CI green on `a57c1da`** (run 46949924842).
- **Merge queue: empty.** Next: S10 chunk G's go and S11 piece L's go, each in its own session, cut from green `a57c1da`.

**S11 piece L started (2 Dec)** on Arnav's "Yes, start piece L now": branch `s11-l-hire-question` from `a57c1da`, in the s11k worktree (memory too low for a fresh install).
- **File call granted:** in `route.ts`, `trialRun` added to the `@stratiq/db/decisions` import; `tryWhatIf` on the member reader (`supabaseEngineReadSource(userDb)`, RLS) and on both practice readers (`practiceSource`).
- **Conditions:**
  - the `companyId` comes from the route, never from the model's tool arguments (with a test);
  - `checkWhatIf` inside `trialRun` is the only limit check;
  - nothing is saved;
  - stand-in only.

**Piece L committed (2 Dec)** on Arnav's "Yes, commit it": `d36bb86` and `42a5458`, on `a57c1da`.
- The coordinator checked: 25 files; `route.ts` is exactly the three grants; the S11 page copy is equal; `hire-trial.test.ts` refuses a company named by the model (`company_scope_violation`). OK'd; the push and PR wait for his yes.
- **#465 (piece L) opened 3 Dec** on Arnav's "push and merge" (in its session), after taking `main` `b3d767e` in by merge commit `716e5cf` (only PROGRESS clashed; both sides kept). Scope re-checked at `716e5cf`: 25 files, +684/-51, `route.ts` exactly the three grants. CI green (run 46983007618, read here).
- **#465 merged (3 Dec)** as `fe00864`, pinned to `716e5cf`. The first merge try was refused by the auto-mode check; Arnav, asked on its own here: **"Yes, merge it (Recommended)"**. **S11's pieces are all merged (G–L).** **`main`'s CI green on `fe00864`** (run 46984537060).
- **For the Decision Lab, after L merges (to w3-s10-screens, on Arnav's word):** "Ask Nova about this" can come back for hires only. It would send "What if we hire {people} people at ${cost} a month each from {Month YYYY}?", built from the founder's own slider values. Growth and cap what-ifs still say "not available yet". **Arnav, asked here 3 Dec after L merged: "Leave it hidden for now".** Not sent to w3-s10-screens; the button stays hidden.

**S10 chunk G started (2 Dec)** on Arnav's "Yes, start chunk G now", in `stratiqai-v1-s10g` / `s10-g-end-to-end` from `a57c1da`.
- His design answer: **"Ready for CI, off for now (Recommended)"**. The browser spec is written for CI's throwaway database, makes its own test company, skips elsewhere, and stays off until browser tests return to CI. His hand list covers the same road on Sandbox Co.
- Scope: `e2e/` plus docs.
- Condition: the spec refuses any Supabase URL that isn't local, never touches the cloud project, and reads nothing from `.secrets`.
- **Scope check at `b40298e`:** 5 files (the new `e2e/s10-what-if-journey.spec.ts`, CHANGELOG, PROGRESS, S10's page copy, the chunk G test list). Right scope, but the only guard was `!process.env.CI` while `localEnv()` reads `.env.local` (the cloud project on Arnav's machine). A hard hostname check (127.0.0.1 or localhost) was asked for before the PR. **Added in `8f77184`:**
- `localStackOnly(url)` comes first in the setup and accepts only 127.0.0.1, localhost or [::1], by exact host;
- its own test refuses the cloud host and look-alikes;
- run by hand with `CI=1` and the cloud URL, it stopped at the guard.

OK'd; the push and PR wait for his yes.
- **#464 (chunk G) opened 2 Dec** on Arnav's "Yes, push and open it", head `162400c`. The only change after `8f77184` is one plan-copy line. `[::1]` is accepted (it's local). Queued to merge on his "merge whichever is green" once CI passes.
- **#464 merged (2 Dec)** as `b3d767e`, pinned to `162400c` (run 46967965408 green; `main` `a57c1da` in the branch; scope `e2e/` plus docs). The first merge try was refused by the auto-mode check, which wanted a fresh yes. Arnav, asked on its own here: **"Yes, merge it (Recommended)"**. **S10's chunks E, F and G are all merged.** **`main`'s CI green on `b3d767e`** (run 46969711645).
- w3-s10-screens drafted 5 lessons on S10's page ("Lessons to add", 2 Dec):
  1. the outage's lost events and the single close/reopen;
  2. an out-of-memory install hidden by a `| tail` pipe;
  3. `TaskStop` leaving `next dev` on its port;
  4. a writing test checks the database address itself;
  5. filling a range input in Playwright.
- The coordinator copies them into `10` at S10's close.
- F's server on 3002 was stopped on Arnav's "Stop F's server on 3002 (Recommended)" after G's install ran out of memory. E's server on 3000 stays up.

**Demo checks run by the coordinator (3 Dec), on Arnav's "So you do these demos and test on your own, and tell me. If everything passes, you close all these three links."** On his "Stop it and start the new": E's old server on 3000 (`stratiqai-v1-s10e`, `524fbd4`) stopped (its command line read first, `taskkill /T` on that tree); a new worktree `stratiqai-v1-w3demo` (detached at `fe00864`) runs on 3000, free stand-in (`ANTHROPIC_API_KEY` blank, no `NOVA_LIVE_MODEL`), nothing charged. Practice tour unless said:
- **S10:** 1 pass (Base/Best/Worst with one-liners); 2 pass (3 hires → July 2027, waterfall 13 −4 9; revenue +10% → September 2027, 13 +11 −13 = 11; first-year cap 5% → August 2027, Caps step −8; Base/Best/Worst rows never moved); 5 pass on the tour (Command Center headline still November 2027); the save box says "Practice tour: saving is off.", Memory's "Your decisions" shows its tour note. **3 and 4 (save, versions, history) not run: Sandbox Co shows "Still reading your books"**: it has no saved engine run, so it has no Decision Lab to save from.
- **S11:** 1 pass (13 months projected, 9.79 months current beside it, Low with its reason, "cover up to November 19, 2026", chips open the rows: cash-out month → Available Cash and each month's Base ending cash); 2 pass (MRR $17,200, Stripe-style $17,200, gap $0, 10 Stripe invoices); 3 pass ("I don't have that yet … Saving a what-if with a reason, or confirming a bank account, adds one."); 4 pass ("Can I afford two engineers?" → asks the cost → "$12,000 a month each" → "Custom scenario, not your base forecast: … July 2027 … On Base … November 2027"); 5 pass (`main` run 46984537060: 70 of 70, release bar met, stand-in only). Hide numbers: tiles blur (including the "November 2027" tile); months in the sentences stay readable, as in S9 B's "dates stay readable". Not run: chunk J's signed-in steps 7–10 (no sales staff account exists).
- **S9:** 1 pass on the tour (Home, Cash Forecast, Revenue, Spending filled); 2 pass (Spending's Income, May 2026 → 3 rows summing to $19,100); 3 pass (`?range=6m&compare=1` on every menu link); 4 pass (Hide numbers on: 0 unblurred dollar or % figures on all four pages, remembered after navigating); **5 fails on Revenue: at 375 px the "How MRR moved" table is 422 px wide and the page scrolls sideways (463 px)**; Home, Cash Forecast, Spending and the Decision Lab fit. 6 (founders' first-look) is Arnav's.
- No console errors.

**Arnav's answers (3 Dec, multiple choice, here):**
- **"Close S11 now (Recommended)"**: S11 is closed (its page has the record; E71–E76 copied into `10`).
- **"Give Sandbox Co numbers first"**: started [w3-sandbox-run](#local_f7675cb4-4370-44e5-9258-589e8a071cef) (`local_f7675cb4-4370-44e5-9258-589e8a071cef`), one engine run for Sandbox Co in the cloud, in `stratiqai-v1-w3demo`, nothing committed. Then the coordinator runs S10's save, versions and history steps there (Arnav is signed in in the browser pane).
- **"Yes, fix it in a new session"**: started [w3-s9-phone-fix](#local_b5cbd7ed-cb02-4558-8fcf-cc1729e08832) (`local_b5cbd7ed-cb02-4558-8fcf-cc1729e08832`), worktree `stratiqai-v1-s9i`, branch `s9-i-revenue-phone` from `fe00864`, port 3002. It is shown to Arnav, then goes through the PR and the coordinator's merge.
- **"Keep dates readable (Recommended)"**.
- **w3-sandbox-run stopped without writing:** Sandbox Co (`is_test`) has synced rows but no `data_coverage` row; the engine's loader skips it, and no live sync writes that row (only the fixture scripts do). Arnav: **"Yes, fix it in a new session"**. The app refused a start on a turn begun by another session's message, so it is a proposal card ("Syncs write data coverage, Sandbox Co gets numbers", `task_815784ea`) for him to start. Lesson E82.
- Arnav: **"Close S10 now (Recommended)"**: S10 is closed on its tests (record on its page; E77–E81 copied into `10`). The hand check of saving waits for Sandbox Co's numbers.
- Arnav started the card himself: [Syncs write data coverage, Sandbox Co gets numbers](#local_0f727350-9a09-49cc-a815-5f0ea07af236) (`local_0f727350-9a09-49cc-a815-5f0ea07af236`).
- **Arnav's standing instruction (3 Dec, before sleeping):** "For the remaining, you just select the recommended options, do the flow, and give me the output. As I am going to sleep now, you just do it step by step, flow by flow. Don't try to start more parallel sessions." Relayed word for word to w3-s9-phone-fix and the sync session.
  - Recommended options are taken and recorded.
  - Merges happen on green, pinned to the tested head.
  - No new sessions.
  - A cloud migration apply waits for his own yes in the morning.
- **File call (coordinator, 3 Dec), to the sync session** (worktree `stratiqai-v1-cov`, branch `s7-h-data-coverage` from `fe00864`). No open PR touches these files. Granted:
  - `packages/jobs/src/functions/quickbooks.ts` and `stripe-data.ts`: one coverage step each, after finish-run and before the engine-run event;
  - a new `packages/db/src/connectors/coverage.ts` and its export line;
  - one line in `docs/data/dictionary.md`, plus CHANGELOG, PROGRESS and the page copy.

  Conditions:
  - coverage comes only from the rows actually stored, scoped to that company;
  - a failed or partial sync never claims more;
  - each of those two rules has its own test;
  - no migration, lockfile, `apps/app` or `packages/engine` change.
- **More for the sync session (3 Dec):**
  - Arnav's answers in its session: "First day with an entry", "Day before the older sync", "Yes, build it now".
  - File call added: the coverage tests go into `packages/db/src/connectors/stores.db.test.ts` as new `it(...)` blocks, because CI runs only that file. They use the file's loopback guard and their own company ids, and clean their own rows. No `package.json` change.
- My demo server on 3000 crashed out of memory (exit 134) and is left off. w3-s9-phone-fix works in `stratiqai-v1-s9j` on `s9-j-revenue-phone` (`s9i` was taken). The cause is that the scroll box lacks `position: relative`, so the table's screen-reader labels escape it.
- **For Arnav in the morning: one paid voice line slipped through (3 Dec, w3-s9-phone-fix, E68).** Its own server on :3002 started Nova's voice "on by default", because the mute is saved per web address. One spoken summary went to ElevenLabs: about 13 s, roughly 130–200 characters. The voice was turned off within seconds and its server restarted with the voice keys blanked. Lesson E83. (The coordinator's demo server had both keys blank.)
- **The phone fix covers four tables:** Revenue "How MRR moved", the Decision Lab's cases, Spending's statement and Memory's track record (`pieces.tsx`, one word, granted). The new test fails before the fix on all four and passes 3/3 after.
- **Sync fix ready, not pushed (3 Dec):** head `531c290` on `s7-h-data-coverage` (one commit on `fe00864`). The coordinator read the scope: 13 files, +547, no deletions; the two sync files only add the `data-coverage` step before `queue-engine-run`; export lines only; no migration, lockfile, `apps/app` or engine change. Local checks green. **The push waits for Arnav's own yes in that session**, because it promised him "Nothing goes to GitHub or the cloud until you've seen it and said yes again." Then CI, then the merge pinned to its head, then his yes for the Sandbox Co re-sync and one engine run, then the coordinator's hand test of S10's saves.
- **S9 phone fix ready (3 Dec):** head `a36bee7` on `s9-j-revenue-phone` (from `fe00864`). The coordinator read the scope: 8 files, +268 −71; ignoring whitespace, only wrapper classes and comments (the `relative` class on 4 tables, `min-w-0` on the Lab's grid cell, a sliding box around the Lab's cases table), the new test `tables-fit-a-phone.test.tsx`, and the docs (its page only). Checked live at 375 px: all 11 tour pages and 11 real-run pages are 375 wide. Checks green. Push and PR OK'd under Arnav's standing words. **Side find for the morning:** the tour's Settings menu link is a 404.
- **#466 (S9 phone fix) merged (3 Dec)** as `d89c741`, pinned to `a36bee7`. CI green: run 46991063888, read here. `main` `fe00864` was already in the branch. Merged under Arnav's standing words; the auto-mode check let it through. **`main`'s CI green on `d89c741`** (run 46991704785). S9 stays open only for the founders' first-look sessions (demo point 6).
- **The sync fix: Arnav's own yes in its session, "Yes, open the PR".** `main` `d89c741` merged in (`dc17019`, parents `531c290` and `d89c741`); the scope is unchanged (13 files, +547); checks green. Push OK'd by the coordinator.
- **#467 (the sync fix) opened at `dc17019`. CI red** (run 46993781434): the new coverage block in `stores.db.test.ts` fails at its own setup. Its insert of the second test company breaks a NOT NULL column (23502). Not the coverage code; the other 10 tests pass. Sent back to the stream for a test-only fix, with the new head to the coordinator before the push.
- **#467 fixed and merged (3 Dec)** as `dad61e2`, pinned to `4160310`. The fix gives the second test company a timezone too (test only). CI green (run 46994730627); the coverage block ran in "Connector stores on the database", 11 of 11. `main` `d89c741` was already in the branch. **`main`'s CI green on `dad61e2`** (run 46995327061). Next: Arnav's own yes in the sync session for Sandbox Co's re-sync and one engine run.
- **Sandbox Co has numbers (3 Dec)**, on Arnav's own "Yes, re-sync and run it" in the sync session, run from `dad61e2`:
  - engine run `7d834b6e-…`: succeeded, trigger refresh, as of 2 Dec 2026, 1,004 result rows, the company's only run;
  - Base's money runs out in January 2027;
  - coverage 20 Jun → 2 Dec 2026;
  - both syncs succeeded and gave one engine run.
- **S10's save hand check is blocked on a sign-in.** The demo server runs `dad61e2` on 3000 with the voice and Anthropic keys blank, but the browser pane's Sandbox Co session has ended (`/command` goes to sign-in). The coordinator never types Arnav's password, so the check waits for him to sign in there in the morning. Then the coordinator runs chunk F's steps 6–13 and chunk G's list on Sandbox Co.
- **Still to do:** mirror `10` (E70–E84) and the S10 and S11 pages into `docs/plan` with the next PR. S9 stays open (founders only).
- **Wave 4 prompt written (3 Dec)** at Arnav's ask: `WAVE-4-MAIN-PROMPT.md` beside `master-plan`.
  - Wave 4 is S13 (checks, action items, the daily email job, the Action required screens, dismissals) and S12 (memory store, capture, recall in answers, the "What I remember" page, smarter over time). S11's finishing was done in Wave 3.
  - The leftovers go to the new coordinator: the S10 hand check, the housekeeping PR, the Settings 404 and the demo server.

**Merge queue (old, before 2 Dec 18:45 UTC):** #461 (CI → his list → his merge yes here) → #462 (CI → his list → his merge yes here; it takes the newer `main` by a merge commit if #461 merges first) → #463 (takes `main` in by a merge commit first; CI → his merge yes here).

**Still to ask Arnav, after S9–S11 close:** when S4 comes back, and what follows (S12, S13).

### Wave 2 (history)

Last updated 30 Nov 2026, evening IST. Taken over from the Wave 1 main session the same day (prompt `C:\Users\arnav\Downloads\WAVE-2-MAIN-PROMPT.md`). Every stream was told its notes now come here.

**`main`:** `70efb2b` (Merge #431, S9 chunk A). Its CI run 46395777611 was running at take-over; nothing merges until it is green.

**Folders now S8 is closed:** `packages/engine`, `packages/jobs/src/engine`, the `docs/engine` folder and a new `packages/db/src/decisions` → **S10**. `packages/db/src/engine-runs` and `packages/mock-run` → **S9**. **S11** keeps `packages/ai`, `scripts/ai`, `docs/ai`. `packages/jobs` (other than `src/engine`) and `packages/email` stay with paused S13; nobody edits them.

| Stream | Session | Branch / worktree | Now | Tokens | PR | Waiting on Arnav |
|---|---|---|---|---|---|---|
| **w2-s9 · Dashboard** | [w2-s9](#local_4ad84be1-ace5-41e2-84dd-49ca95adf0fd) | `s9-d-rooms` / `stratiqai-v1-s9d` | A, B, C merged (#431, #437, #439). Chunk D, the rooms, building (go: "Yes, start chunk D") | — (port 3000 holder) | — | Direct D's look |
| w1-s9 · Dashboard (closing) | [w1-s9](#local_58a094aa-57b1-4c9b-93e4-70f0a853b959) | — | Archived 30 Nov; B handed to w2-s9 | — | #431 merged | — |
| w1-s10 · Plan | [w1-s10](#local_f8984280-7d65-4091-acac-58be0251fddf) | `s10-a-assumptions-model` / `stratiqai-v1-s10` (`4f7159a`) | Chunk A in the merge queue; stops after #433 (the backend is w2-s10's) | — | [#433](https://github.com/ARNAV2684/StratiqAI/pull/433), contains `70efb2b`, CI run 46396003170 running | — |
| **w2-s11 · AI brain** | [w2-s11](#local_896d76e4-768e-4b6e-9fd1-5dffbd528646) | `s11-b-fuller-answers` / `stratiqai-v1-s11b` | S11.8.1, S11.8.2, S11.8.6 (go: "Yes, start both now") | — (CI after the browser-test PR; database after S10 chunk D) | — | Its seams; later the go for S11.6.3 |
| w1-s11 · AI brain (closing) | [w1-s11](#local_8204d832-e6bc-41ff-a55d-4e74664fd369) | `s11-a-brain` | Wave 1 merged (#429, `bbf077b`); archived 30 Nov | — | #429 merged | — |
| **w2-s10 · S10 backend** | [w2-s10](#local_7cb1a345-9f86-4574-b752-434f392c06c6) | `s10-b-store` / `stratiqai-v1-s10b`; chunk C on `s10-c-rules` / `stratiqai-v1-s10c` (stacked on B) | Chunk B done (#436, merge yes "Ran it, merge it"); chunk C building (go: "Yes, start chunk C"; seams "All four below (Recommended)"). C adds the `./decisions` export line to `packages/db/package.json` (coordinator OK, no lockfile change) | **Database** (kept through D) | [#436](https://github.com/ARNAV2684/StratiqAI/pull/436) | Chunk C's view and list |
| w1-s12 · Memory (paused) | [w1-s12](#local_d4763d49-8201-4660-ab56-7a5728b639ee) | `s12-a-memory-kinds` / `stratiqai-v1-s12` (`62532f0`) | Paused after piece 2; #434 in the queue | — | [#434](https://github.com/ARNAV2684/StratiqAI/pull/434), CI green but lacks `70efb2b` | — (resume question after S9–S11) |
| w1-s13 · Alerts (paused) | [w1-s13](#local_6f569c22-a1dd-490b-82cb-a5e0e8e646c1) | `s13-a-check-catalogue` | Paused; #428 merged | — | — | — |

**Wave 1 closed (Arnav, 30 Nov: "Implement B and close everything related to Wave 1 by yourself. Wave 1 main prompt, close it. W1S10, W1S11, W1S9, W1S13, and W1S12, close all."):**
- archived by the coordinator: Wave 1 main, w1-s10, w1-s13;
- w1-s9, w1-s11 and w1-s12: archived by Arnav from the sidebar (30 Nov). **All Wave 1 sessions are closed.** Their folders and branches stay;
- their last jobs moved (Arnav: "B · Lightest on memory: no new session"): **w2-s9** pushes chunk B from `stratiqai-v1-s9b` (`7e774ff`, clean, never pushed) and opens its PR; **the coordinator** catches #434 up (`main` in, CHANGELOG and PROGRESS lines, docs only) and merges it. w2-s11 works from S11's page and `w1-s11-handover-for-coordinator.md`.

**Held for S9 until S10 chunk B merges** (w2-s10's wording for `saved-run-contract.md`): replace "Custom is chart-only, never saved" with "A trial run of Custom is never saved. Once a company has saved a what-if (S10), every run also saves that what-if's line under the scenario `custom`, for the forecast numbers only (the database refuses any other metric: `engine_results_custom_forecast_only`). Only the scenarios chart reads it, through `customSeries` in `@stratiq/db/decisions` (S10 chunk D). Cards, Base, Best, Worst, the email and Nova's answers about today's numbers never read `custom`." In its facts table, the hire what-ifs row: "Not saved" → "Saved with the company's what-if line (`custom`, `forecast_hire_cost` per month) once a what-if is saved (S10 chunk C)". Also granted: w2-s10 edits `docs/data/dictionary.md` in chunk B.

**File call (coordinator, 30 Nov):** w2-s9 may make small edits to `e2e/*.spec.ts` that keep a spec true to the shell it changed (E23), in the same PR. First one: `e2e/app-tour.spec.ts:40`, the "Ask Nova" textbox became the search combobox "Search, or ask Nova" in chunk B (#437's last browser-test run failed on it). The specs are kept, not deleted or switched off.

**File call (coordinator, 30 Nov):** `docs/engine/saved-run-contract.md` is **S9's** (it owns the run contract), though the rest of `docs/engine` is S10's. S10 sends any wording it needs there through the coordinator.

**File call (coordinator, 30 Nov, chunk E):** `scripts/mock-run/` (the practice-run build scripts, last touched by S8.4.2) is **S9's** to edit, for the generator of the practice company's sample rows. It reads `packages/engine` and its fixtures, read only.

**File call (coordinator, 30 Nov, S11.5.1):** with the database token, w2-s11 may append Globex fixture rows for its new tables (conversations, conversation_messages, nova_usage) to `supabase/tests/database/0011_every_company_table.test.sql`. Append only, as S10 B did. Branch `s11-e-conversations` / `stratiqai-v1-s11e`, cut from `6872747`. Arnav's choices: a chat is readable by its person plus owners/admins; delete hides it for 30 days, then it's gone; staff see it only by break-glass.

**File call (coordinator, 1 Dec, S9 F):** w2-s9-fgh may add one `overflow-x-auto` wrapper around TrackRecord's table in `packages/ui/src/nova/pieces.tsx` (the phone layout, S9.5.2), with nothing else in that file. It doesn't touch S4's ReadingBooks. Reason: E43 (the file is shared with parked #402). Also new files for the speed budget (S9.5.4, Arnav: "Under 2.5 seconds"): `e2e/app-speed.spec.ts` (read only, no sign-in, runs where e2e runs, not in CI) and `docs/design/app-speed-budget.md`. No existing spec, doc, playwright config or workflow changes.

**File call (coordinator, 2 Dec, S9 G; narrowed):** w2-s9-fgh may edit only InsightCard in `packages/ui/src/nova/pieces.tsx` ("on spending" with Arnav's OK; no "0%" for a missing change). TrustLine, LandedList and ReadingBooks are untouched; S9 built its own copies in `apps/app` (E43). It may also add three G preview states (`?state=short|quiet|first`) to the accessibility list in `e2e/s2-checks.spec.ts`.

**File call (coordinator, 2 Dec, S10 E0):** for three metrics only (`runway_danger_cash`, `mrr_growth`, `forecast_lower_confidence`; Arnav: "Add to the answer key (Recommended)", "Complete months only (Recommended)"), w2-s10 may edit `docs/data/metric-map.yaml` and `scripts/fixtures/answer-key/build_answer_key.py`, adding new rows only to the regenerated `docs/data/answer-key.csv`/`.md`. It may also regenerate S9's `packages/mock-run/src/practice-run.generated.ts` via `pnpm mock-run:build` (no hand edits). If both S9 G and S10 E0 regenerate it, whoever merges second merges main in and re-runs the build. No migration.

**File call (coordinator, 2 Dec, S9 H):** w2-s9-fgh may add `docs/design/first-look-test.md` (the path S2.5.3 named) in a docs-only PR on `s9-h-first-look`: the script, tick sheet, pass line and an empty findings table. Founders by initials only (the repo is public). Arnav's choices: "Sample Co preview", "20 min, video call", "S2's set + honest states", "Script feeds your skill".

**S9 placed its Wave 2 items (30 Nov):** the "Last run failed" any-status read goes in chunk F (S9.5.1); the `saved-run-contract.md` line goes in chunk C (docs only).

**Tokens now:** CI: nobody (#442 merged `acfa53d`) · database: nobody (w2-s11 released it with #449 `ed55001`; last pgTAP `0020`, next `0021`; cloud and repo agree at 20261130162519) · formerly w2-s10 (order: S10 chunk B → S10 chunk D's `save_custom_change` → S11.5; w2-s10 checks in with the coordinator before D's migration; last pgTAP on `main` `0018_assumptions_and_decisions`, next `0019`; S10 D checked in 30 Nov, its migration is underway) · lockfile: nobody · jobs: nobody.

**Merged in Wave 2:** #433 (S10 chunk A, the assumptions model), merged 30 Nov as `034bef3` by the coordinator, pinned to `4f7159a`; PR CI run 46396003170 and `main`'s run 46395777611 on `70efb2b` both green; Arnav: "merge sequentially when pr ci checks are done" and, in the coordinator session, "If it is green, merge those S10 and S12".

**Browser tests out of CI:** Arnav, 30 Nov, in the coordinator session: "why why are you using the browser test? ... Remove it from the flow as of now. I will do those browser tests." The coordinator holds the CI token for this one PR, [#435](https://github.com/ARNAV2684/StratiqAI/pull/435) (`ci-no-browser-tests`, made in the idle `stratiqai-v1-s8close` worktree): the Playwright steps leave `ci.yml`, `e2e/` unchanged, CLAUDE.md and `docs/process/how-we-work.md` updated. Merges as soon as it's green, on those words. Then the CI token goes to S11 (S11.6.3).

**Open stream PRs (diffs checked by the coordinator, 30 Nov):** [#437](https://github.com/ARNAV2684/StratiqAI/pull/437) S9 chunk B (head `e0f508a`, contains `034bef3`; 33 files, all in `apps/app` and `packages/ui`; Arnav OK'd the push in w2-s9: "Yes, push B and open its PR"). [#436](https://github.com/ARNAV2684/StratiqAI/pull/436) S10 chunk B (its migration, pgTAP `0018` and the `0011` sweep, the types, `packages/db/src/decisions`, `docs/engine`, and `docs/data/dictionary.md` as granted). Each merges only after Arnav has run its "Test it yourself" list and said yes.

**#435 merged** 30 Nov as `51aae42` (PR CI green in 7m7s, run 46402120471, ending at Build). **CI no longer runs the browser tests.** **CI token → w2-s11** (30 Nov) for S11.6.3, the eval on PRs touching `packages/ai`/`scripts/ai`, on Arnav's go "Yes, start it now" and "Currently, use free Standin only..."; the `checks` job stays required and unchanged in name, `contents: read`, score in the job summary, no key in CI.

**#434 merged** 30 Nov as `2ed3c14` (the coordinator brought `51aae42` in and added S12's CHANGELOG and PROGRESS lines, as w1-s12 was closed; PR CI green in 4m33s, run 46403440159; `main` green on `51aae42`, run 46403309896).

**[#439](https://github.com/ARNAV2684/StratiqAI/pull/439) S9 chunk C (Home)**, stacked on #437 (base `s9-b-shell`, head `aa4960a`; 13 files: `apps/app`, `packages/ui/src/nova/charts.tsx`, `docs/engine/saved-run-contract.md`; diff checked). Arnav directed the look ("Cash today", "Lower confidence"). Retargets to `main` after #437 merges.

**Cross-stream fix (found by w2-s10, 30 Nov):** `apps/app/src/lib/run/company-run.ts` throws on scenario `custom`. Once S10 chunk C is on `main`, a company with a saved what-if would break every screen. w2-s9 adds "skip `custom` rows" with a test in #439. **S10 chunk C merges only after #439.** `packages/mock-run` `Scenario` gains `custom` before S10 chunk E (S9's file).

**Note for S10 (later, not chunk B):** the saved run has no confidence per forecast month; Home derives it with the read API's `resultStatus` rule from `SHORT_HISTORY_MONTHS`, `FIRST_YEAR_MONTHS` and `history_months`. A saved per-month confidence row would let screens read it like any other figure. w2-s10 (30 Nov): left out of chunk C. It isn't a what-if change; it would need a metric-map entry, answer-key rows (or a decision to keep it out) and Arnav's word. It's cheap (24 rows a scenario, no table). Possible small piece after C if Arnav wants it; Home's rule gives the same answer meanwhile. **Second engine ask from S9 (chunk D, 30 Nov):** the run saves no MRR growth figure (month over month), so Revenue shows "not saved yet" (Arnav's choice). Both rows (MRR growth, per-month confidence) are new saved metrics: a small S10 piece after chunk C, only on Arnav's word (metric map, answer-key rows or a decision to keep them out).

**#436 merged** 30 Nov as `7d8206b` (S10 chunk B, the store; Arnav in w2-s10: "Ran it, merge it"; PR CI green, run 46405895112; `main` green on `2ed3c14`). Its cloud migration: Arnav in w2-s10, 30 Nov, "Yes, apply it to the cloud"; applied after `main` is green on `7d8206b`, then a small follow-up PR `s10-b-cloud` (stamped file name, types from the cloud, advisors, the `docs/runbooks/supabase.md` log row, granted as in #427).

**#437 merged** 30 Nov as `939882c` (S9 chunk B, the shell; Arnav in w2-s9 after running its list: "As of now, I have checked chunk B, and chunk B is fine for right now. ..."; audit of B against C–G found nothing blocking; one-line `e2e/app-tour.spec.ts` fix; PR CI green, run 46407375895; `main` green on `7d8206b`, run 46406971747).

**#438 merged** 30 Nov as `f029542` (S11 fuller answers and "how sure"; Arnav in w2-s11: "Yes, merge it", "run these command by yourself and give me report"; PR CI green, run 46408843153; `main` green on `939882c`, run 46408466303).

**Merges paused briefly (30 Nov, ~11:31 UTC): GitHub Actions wouldn't start jobs.** `main`'s run 46410078365 on `f029542` (#438 merge) failed in 3 s; the job's annotation: "The job was not started because recent account payments have failed or your spending limit needs to be increased." No re-run while private (E48). **Resolved the same hour:** Arnav, "Make this repo public, as public doesn't have any spending time limit. And then continue." Before switching, the coordinator searched every branch's full history for key patterns (no Docker for gitleaks): only the secret scanner's fake test string matched. `ARNAV2684/StratiqAI` is **public** since 30 Nov; the run on `f029542` was re-run and passed (run 46410078365). Merges resumed. Everything pushed is public from now on.

**#440 merged** 30 Nov as `de40734` (S10 chunk B's cloud follow-up: the stamped migration name `20261130112006`, types from the cloud, the runbook row; Arnav: "you run it and give me report here", then "Yes, merge it"; PR CI green, run 46412904225; `main` green on `f029542`, run 46410078365). Repo and cloud agree again.

**#439 merged** 30 Nov as `e9d17f8` (S9 chunk C, Home, with companyRun leaving out `custom` rows; Arnav in w2-s9: "you run here and tell me is everything fine or not", then "Yes, merge chunk C"; PR CI green, run 46413929366; `main` green on `de40734`, run 46413589427).

**#441 merged** 30 Nov as `15be2f2` by w2-s10 on Arnav's word in its session ("Ran it, merge it", then "You run it here give audit and if everything is fine merge it"), after the coordinator confirmed no other merge was running and checked the diff; pinned to `0f7cfa4`, PR CI run 46419227550 green; `main` green on `e9d17f8` before. S10 chunks A, B, C are on `main`; the saved-run-contract wording went to w2-s9 for chunk D.

**Merged 30 Nov:** [#442](https://github.com/ARNAV2684/StratiqAI/pull/442) S11.6.3 → `acfa53d` (Arnav in w2-s11: "Yes, merge it"). CI token handed back: free.
- [#443](https://github.com/ARNAV2684/StratiqAI/pull/443) S9 chunk D, the Revenue rooms → `8926dd9` (Arnav in w2-s9: "Yes, merge chunk D"; list run by S9 at his "Yes, run it").
- [#444](https://github.com/ARNAV2684/StratiqAI/pull/444) S11.5.2–S11.5.3, Nova's limits rules → `a7aae71` (Arnav in w2-s11: "Yes, merge it").
- [#445](https://github.com/ARNAV2684/StratiqAI/pull/445) S10 chunk D, save with a reason → `6872747` (merged by w2-s10 after the coordinator's confirm; Arnav: "check all the cases here and if everything is fine merge it"). The cloud apply of 20261130144153 waits for his own yes.
- [#446](https://github.com/ARNAV2684/StratiqAI/pull/446) S9 chunk E, the drill-down → `1b4b09b` (Arnav in w2-s9: "Yes, merge chunk E"; list run by S9 at his "Yes, run it", steps 1–15 passed).
- [#447](https://github.com/ARNAV2684/StratiqAI/pull/447) S10 chunk D's rename + runbook row → `ece23f1` (merged by w2-s10 after the coordinator's confirm; Arnav: "Yes, merge it"). The repo and the cloud agree; S11 may apply to the cloud on Arnav's own yes.
- [#448](https://github.com/ARNAV2684/StratiqAI/pull/448) S11.5.1, Nova's chats saved → `138ab31` (Arnav in w2-s11: "check if evrything right merge"). The cloud apply of 20261130171500 waits for his own yes; w2-s11 does it and keeps the database token until then.
- [#449](https://github.com/ARNAV2684/StratiqAI/pull/449) S11.5.1's rename to the cloud's stamp 20261130162519 → `ed55001` (Arnav in w2-s11: "you checked check it if everything right merge it"). The cloud apply was done on his "Yes, apply it". S11.5 (5.1–5.3) is done for Wave 2.
- [#451](https://github.com/ARNAV2684/StratiqAI/pull/451) S9 piece F, quality → `2ec4c9d` (Arnav in w2-s9-fgh: "Yes, merge piece F"; list run by S9 at his "You run it"). **Wave 3's gate (S9 A–F merged) is met.** Main green at `2ec4c9d` (run 46608033697). Arnav (2 Dec, multiple choice): **"S9 G first, then chat"**. S9 keeps `apps/app` and `packages/ui` through G; S11's chat screens (Wave 3, turn 1) start after G merges, in a new session on his go; H can run beside them.
- [#452](https://github.com/ARNAV2684/StratiqAI/pull/452) S9 piece G, a real company's facts → `9b4f80c` (Arnav in w2-s9-fgh: "Yes, merge piece G"; list run by S9 at his "You run it"). Per Arnav's "S9 G first, then chat", the screens are now free for S11's chat (Wave 3, turn 1), which starts on his go.
- [#453](https://github.com/ARNAV2684/StratiqAI/pull/453) S9 piece H, the first-look test script → `0b440b9` (Arnav in w2-s9-fgh: "Yes, merge piece H"; 2-step list run by S9 at his "You run it"). The founder sessions are Arnav's.
- [#454](https://github.com/ARNAV2684/StratiqAI/pull/454) S10 E0, the three saved numbers → `7bda96f` (merged by w2-s10 after the coordinator's confirm; Arnav: "Yes, merge it"; his list was run in w2-s10: 16 and 4 passed). No migration, no cloud step. S10's Wave 2 work is done.
- [#455](https://github.com/ARNAV2684/StratiqAI/pull/455) S9's last Wave 2 piece, the three saved numbers on screen plus E0's five findings → `03acfae` (Arnav in w2-s9-fgh: "Yes, merge the follow-up"; 8-step list run by S9 at his "You run it"). The first CI on `c0e6fde` failed at "Start Supabase local" (port 54322 in use on GitHub's runner, E45); the re-run passed. **Wave 2 for S9–S11 is complete** (S13's Wave 2 stays paused).

**Building:** S10 chunk D, save with a reason (S10.2.2, S10.6.3, S10.4.2), on `s10-d-save` / `stratiqai-v1-s10d`, cut from `15be2f2` (Arnav's go in w2-s10, test points "All five below (Recommended)"). Nothing goes to the cloud without his own yes.

**Building:** S11.5.1–S11.5.3 (conversations and messages, rate limits + monthly AI budget + cost per answer, retention + delete a conversation) on Arnav's "go for all" in w2-s11 (30 Nov). The code that needs no database comes first, on `stratiqai-v1-s11d` cut from green main. The migration waits for the database token after S10 D. His go also covers Wave 3 (S11.4 screens, S11.8.5, S11.3.4) and Wave 4 (scenario tools, S11.8.7), but those start only when the coordinator opens the wave.

**Winding down (Arnav, 30 Nov: "Currently, S10 and S9 are working, and after completing their work (whatever they are working on), stop them."):** S10 finishes chunk D (#445 merged; cloud apply only on his own yes). S9 finishes chunk E up to a green PR with its test list. Neither starts anything new, and the coordinator stops both sessions once they report done. S11 is idle and waits for the database token.

**Building (1 Dec):** S9 pieces F, G and H, in that order, in the new session [w2-s9-fgh](#local_8df9d072-9ebc-402f-bc00-8174b13dd081) (Arnav, 1 Dec: "start s9 piece f,g and h work on new session workstream"). F is Wave 3's gate; H needs founders Arnav brings. One worktree per piece, starting with `stratiqai-v1-s9f` / `s9-f-quality` from `ed55001`.

**Building (2 Dec):** S10, one small engine piece in [w2-s10](#local_7cb1a345-9f86-4574-b752-434f392c06c6), restarted on Arnav's "Yes, all three now" (asked by the coordinator). It saves three numbers for S9's screens: the runway danger line (S9.6.6), monthly MRR growth and per-month confidence. These were not in S10's Wave 2 plan; S9 asked for them while building. The database token is free; S10 asks before any migration.

**Wave 2 first (Arnav, 2 Dec):** "so first finish wave 2 completely and tell me then report me then we will start wave 3 in seperate flow so dont touch any component of wave 3 until i say so". Wave 2 leftovers for S9–S11: S10 E0 (push and PR), S9's follow-up wiring its three numbers (after E0), and S9 H's script and checklist (the founder sessions are Arnav's). **No Wave 3 work** (chat screens, scenario screens, Action required) until he says so; Wave 3 runs as a separate flow. S13's Wave 2 stays paused.

**Merge queue (one at a time):** empty.

**Wave 3 handover (2 Dec):** Arnav: "wave 2 is completely finished ... Give me a prompt for wave 3 to start that wave 3 in a separate session". The prompt is `C:\Users\arnav\Downloads\StratiqAI\WAVE-3-MAIN-PROMPT.md`. Nothing of Wave 3 has started; the Wave 3 coordinator takes over this board, the queue and the tokens when Arnav starts it.

**S11's scenario tools move into Wave 3 (Arnav, 2 Dec, multiple choice): "Move into Wave 3 (Recommended)".** `get_scenarios`, `get_assumptions`, `get_decisions` and S11.8.7 are built by S11 after its chat screens merge, beside S10's screens turn (backend only, `packages/ai/src/tools` and the eval). So Wave 3 closes both S10 and S11.

**Stopped 30 Nov (Arnav's wind-down):** w2-s9 after chunk E (closing message in; F, G, H not started, each needs its own go; worktrees s9b–s9e kept). w2-s10 after chunk D (#445 `6872747`); cloud apply done on Arnav's "Yes, apply it" (stamped 20261130154613); one loose end: the rename + runbook-row PR (repo file 20261130144153 → 20261130154613), asked of Arnav in w2-s10.

**Left alone:** #402 (S4, parked); #450 (draft `parked/nova-usage-dashboard`, "Nova usage dashboard in Settings", opened 30 Nov by anshu-cpu11 at Anshuman's request, outside the plan; it touches `apps/app`, `packages/db/src/conversations` and the lockfile; waits for Arnav's decision).

**Arnav's words in the coordinator session (30 Nov, multiple choice):**
- who builds S10's Wave 2 backend: **"A fresh session (Recommended)"** (`w2-s10`; starts only on its own go);
- S11's release bar: **"The proposed bar (Recommended)"** (100% on numbers, sources, plain English and honesty; 95% on the rest). Passed to S11 for its page;
- the old parked S11 copy: **"Close it, keep a backup (Recommended)"**. #380 closed 30 Nov with a note; `parked/s11-ai-cfo` kept (`07749c9`);
- S10 builder go: **"Yes, start it now"** (chunk B only) → [w2-s10](#local_7cb1a345-9f86-4574-b752-434f392c06c6) started;
- then, in his own words: "First, handle the S10 and S12 work, which are left for the Wave1 orchestrator, and then start the three parallel workstreams, which are the S9 workstream, S10 workstream, and S11 workstream. I don't know why you haven't started it, but check and start it also." So: #433 then #434 merge first; S9 pushes B, opens its PR and starts chunk C; S11 starts S11.8.1, S11.8.2, S11.8.6; S10's builder is already running;
- in the w2-s10 session (relayed): "start a new, fresh session for S9 and S11 below this wave 2 only ... S9 will pick up from chunk C and S11 will pick up from where he left." Asked here on its own: **"Yes, start both now"**. The app wouldn't start them from a turn opened by a session message, so both are proposal cards for Arnav to tap: `w2-s9` (chunk C on, stacked on `s9-b-shell`) and `w2-s11` (S11.8.1, S11.8.2, S11.8.6). w1-s9 finishes chunk B only (push, PR); w1-s11 stops and sends hand-over notes;
- the browser-test CI change: asked, not answered (he sent the message above instead). No go yet; S11.6.3 waits behind it.

---

### Wave 1 board (history, kept by the Wave 1 main session)

Last updated 30 Nov 2026, afternoon IST.

**`main`:** `1bf3d1e` (Merge #430, S8 chunk F). Its CI run 46314916161 is **green** (17 min 35 s). Every stream was told to merge it in before its next chunk.

**S8 chunk F is done:** merged as #430. S8 was closed 30 Nov (Arnav: "close s8", then "Close S8, don't start S9"). Its closing PR #432 (docs only, from his own session) is open.

**Wave 2's gate is open.** The handover prompt is `C:\Users\arnav\Downloads\StratiqAI\WAVE-2-MAIN-PROMPT.md`. A Wave 2 main session starts only on Arnav's go in the main session (a go relayed through a stream doesn't count, E40).

**Notes for Wave 2:** `docs/engine/saved-run-contract.md` still names `latest(companyId)`, but S9 A reads through `companyRun` (update when the doc is next touched); `docs/engine/README.md` needs an index line for `checks.md`; S13's top-3 customer share note is in `w1-s13-notes.md`.

| Stream | Session | Branch / worktree | Current chunk | Tokens held | PR | State |
|---|---|---|---|---|---|---|
| S8 F (Arnav's own session) | Arnav's | `s8-f-competitor-facts` / `stratiqai-v1-s8f` | S8.8, done | — | [#430](https://github.com/ARNAV2684/StratiqAI/pull/430) merged; [#432](https://github.com/ARNAV2684/StratiqAI/pull/432) (S8 close) open | F merged 30 Nov |
| w1-s9 · Dashboard | [w1-s9](#local_58a094aa-57b1-4c9b-93e4-70f0a853b959) (`local_58a094aa-57b1-4c9b-93e4-70f0a853b959`) | `s9-a-real-numbers` / `stratiqai-v1-s9a` (now at `411a606`, not pushed) | Chunk A (go: "Yes, start piece A now", 30 Nov) | — | — | Started 30 Nov on Arnav's "Yes, start S9 now". Chunk A is PR [#431](https://github.com/ARNAV2684/StratiqAI/pull/431), CI green, Arnav's yes given in the S9 stream ("Yes, merge it", 30 Nov); second in the queue. Chunk B ("go piece B") is building in `stratiqai-v1-s9b`, `s9-b-shell`, stacked on A. "Last run failed" moved to Wave 2 (Arnav, 30 Nov: "Later, in Wave 2 (Recommended)"), when S9 owns the read API |
| w1-s11 · AI brain | [w1-s11](#local_8204d832-e6bc-41ff-a55d-4e74664fd369) (`local_8204d832-e6bc-41ff-a55d-4e74664fd369`) | `s11-a-brain` / `stratiqai-v1-s11` (not pushed) | Chunk A | **Lockfile** | [#429](https://github.com/ARNAV2684/StratiqAI/pull/429) open. Merges only on Arnav's separate yes, after #428 | Started 30 Nov. API key confirmed present (by name) |
| w1-s10 · Plan | [w1-s10](#local_f8984280-7d65-4091-acac-58be0251fddf) (`local_f8984280-7d65-4091-acac-58be0251fddf`) | `s10-a-assumptions-model` / `stratiqai-v1-s10` (not pushed) | The assumptions model (waiting for memory to free up before install) | — | — | Started 30 Nov |
| w1-s12 · Plan + embeddings test | [w1-s12](#local_d4763d49-8201-4660-ab56-7a5728b639ee) (`local_d4763d49-8201-4660-ab56-7a5728b639ee`) | `s12-a-memory-kinds` / `stratiqai-v1-s12` (last `a371a9e`); scratch `..\s12-embeddings-spike\` | Pieces 1–2 done: plan, ADR-0095 memory kinds (Accepted by Arnav) | — | [#434](https://github.com/ARNAV2684/StratiqAI/pull/434), merging `bbf077b` in | **Paused** after piece 2. The embeddings test needs no keys ("Only the free one"); it waits for S12 to resume ("Not yet") |
| w1-s13 · Plan + email template | [w1-s13](#local_6f569c22-a1dd-490b-82cb-a5e0e8e646c1) (`local_6f569c22-a1dd-490b-82cb-a5e0e8e646c1`) | `s13-a-check-catalogue` / `stratiqai-v1-s13` | Chunk A, the check catalogue: done | — | [#428](https://github.com/ARNAV2684/StratiqAI/pull/428), CI green; diff checked (only its own 4 files). **Arnav: "Yes, merge it" (30 Nov).** First in the merge queue; merging the new `main` in first | Started 30 Nov. Email template waits for a free code slot |

**Tokens now:** lockfile: S11 · database: nobody (S8 F has merged) · CI: nobody · jobs: nobody.

**Merge queue (one at a time):** #431 (S9 A, Arnav's yes; its turn now, taking in `d70fbe1`) → #429 (S11, no yes yet; merging `main` in) → #433 (S10 plan, no yes yet).

**Left alone:** #402 (S4, parked), #380 (parked S11).

**Arnav's words on the four streams (30 Nov):** he ticked S11, S10, S12 and S13 and wrote "Start all, but don't merge until I say so." **No merge happens without his separate yes.**

**Merges done in Wave 1:** #428 (S13 chunk A, the check catalogue), merged 30 Nov as `d70fbe1` on Arnav's "Yes, merge it". #429 (S11's brain), merged 30 Nov as `bbf077b` by the S11 stream on Arnav's "you merge" (CI run 46388413688). #431 (S9 chunk A), merged 30 Nov as `70efb2b` on Arnav's "Yes, merge it", pinned to its tested head `e094f6c`. (#430 S8 F and #432 S8 close were merged from Arnav's own S8 session.)

**Paused (30 Nov):** S12 and S13, each after its current piece.

**Arnav's merge word for #431, #433 and #434 (30 Nov, in the main session):** "merge sequentially when pr ci checks are done". The main session merges them one at a time in that order, each after its checks are green and it has taken the newest `main`.

**Folder calls made by the main session:** S9 piece B may edit `packages/ui/src/nova/pieces.tsx` to mark figures for Hide numbers (SourceChip, insight movers, ActionCard, MemoryCard; a new `figures.tsx`; no logic). Parked S4 (#402) edits only `ReadingBooks` in that file. Whichever lands second takes the other's change with a merge commit (E25).
