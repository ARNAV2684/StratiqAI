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

## S9–S11 board (kept by the Wave 3 coordinator since 2 Dec, session "WAVE-3 main prompt"; before that by "WAVE-2 main prompt")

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
| 1 | **w3-s11-chat** · Nova's chat screens (S11.4.1–S11.4.5, S11.8.5, S11.3.4) | [w3-s11-chat](#local_8bc818f1-38c3-4d10-83b4-86430f48a72a) (`local_8bc818f1-38c3-4d10-83b4-86430f48a72a`) | from `stratiqai-v1-s11g` / `s11-g-<slug>`, one per chunk, cut from green `main` | Started 2 Dec on Arnav's "Yes, start it now" (opens the stream only). Briefing him first; each chunk needs its own go in its session. Owns `apps/app` (not onboarding) and `packages/ui` this turn; port 3000 holder | — | — | Its briefing, the chunk go, the look of every screen; the reminder about a paid real-Claude run of the question bank |
| — | S11 · the scenario tools (after turn 1 merges; backend only) | — | — | Not started | — | — | Its go, after the chat screens merge |
| 2 | S10 · the scenario screens (chunks E, F, G) | — | — | Not started | — | — | Its go, after turn 1 merges |
| — | S9 · the "Done when" demo | [w2-s9-fgh](#local_8df9d072-9ebc-402f-bc00-8174b13dd081) (stopped) | — | Wave 2 work merged | — | — | The demo, then "Move to the next sprint"; the founder first-look sessions are his |

**Arnav's words in the Wave 3 coordinator session (2 Dec, multiple choice):**
- the Nova usage page (#450): **"Keep it parked (Recommended)"**. It stays a draft, untouched; the chat stream doesn't build on it or fold it in. Decided again after S9–S11 close;
- the screen order: **"One at a time (Recommended)"**. Chat first, then scenarios; S10's screens start only after S11's chat screens merge;
- S9's demo: **"After founder sessions (Recommended)"**. One walk of all six points once he has run the first-look sessions; it doesn't block Wave 3;
- the go for turn 1, asked on its own (the question said yes starts a new session that builds; no option marked recommended): **"Yes, start it now"**. Started [w3-s11-chat](#local_8bc818f1-38c3-4d10-83b4-86430f48a72a), fresh, no shared worktree. Its brief: the seven blocks; owns `apps/app` and `packages/ui`; `packages/ai` and the read APIs read-only (edits by file call); `pieces.tsx` only on a file call (E43); #450 untouched; no table without the database token; no paid model call without Arnav's yes.

**Still to ask Arnav (each on its own, not yet asked):** the coordinator's housekeeping PR (lessons from the S9, S10 and S11 pages into `10`; the ADR index lines for ADR-0090, 0091 and 0095; `09`, `10` and this guide copied into `docs/plan/`). After S9–S11 close: when S4 comes back, and what follows (S12, S13).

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
