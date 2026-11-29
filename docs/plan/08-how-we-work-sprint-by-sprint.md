> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/08-how-we-work-sprint-by-sprint.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# How we work: sprint by sprint, markdown first

Back to the [master plan](README.md) · the flow: [`09-recommended-flow.md`](09-recommended-flow.md) · mistakes not to repeat: [`10-lessons-learned.md`](10-lessons-learned.md)

**Set by Arnav on 20 Nov 2026.** These rules apply to every Claude session on StratiqAI from now on. They come before any other ordering in this plan.

## Why

The overnight run (19 Nov) built many things at once and out of order. Arnav saw a mess, not a story. He needs every sprint mapped out in his head, including the ones already done. So we walk the plan from the start, **S0 → S1 → S2 → S3 → …**, one sprint at a time. Each sprint is either briefed (if it's done) or explained (if it isn't), and Arnav controls every step.

## The walk

1. **Go in number order:** S0, S1, S2, S3, … S16. The website lane comes in at its place in [`09-recommended-flow.md`](09-recommended-flow.md).
2. **For each sprint, the session reads its page in [`sprints/`](sprints/README.md)** (simple words, state, dependencies). It checks that the sprints it needs first are done; if one isn't, it says so, and Arnav decides whether to wait or go ahead. It then **works out the sprint's real state** from the repo, `docs/sprints/PROGRESS.md` and the sprint's log. Then it does one of three things:

| The sprint is… | The session… | Then waits for |
|---|---|---|
| **Done** | Briefs Arnav: what the sprint was meant to do, what was built, where it is, and how it works, in very simple terms | "Move to the next sprint" |
| **Done, with flaws or loose ends** | Briefs Arnav the same way, then lists each flaw or missing piece in plain words, with a recommended fix for each | "go" (fix them) or "Move to the next sprint" (leave them, noted) |
| **Not started, or partly built** | Explains in very simple terms what the sprint will do, how it will do it, which chunks in which order, and what Arnav must decide or provide | "go" (build it) |

3. **Two phrases control everything. Nothing else counts.**
   - **"go"**: build exactly what was just explained (a sprint, a chunk or a fix). Without "go", nothing is implemented.
   - **"Move to the next sprint"**: close this sprint and start the next one's briefing. Without it, the session stays on the current sprint.
   - "ok", "looks good", "nice" and silence are **not** "go" and are **not** "Move to the next sprint". When in doubt, ask.
4. **Frontend sprints (S2, S4's screens, S9, S10's screens, S11's chat, S12's memory page, the website):** Arnav redirects the look. The session shows each screen running locally, waits for his direction, then builds exactly what he said, and shows it again.
5. **While building:** one chunk at a time. At the end of each chunk, the session shows what changed and waits before the next chunk, unless Arnav's "go" covered the whole sprint. The repo rules still apply: branches, CI green before merge, docs on every change, no secrets.
   - **GitHub's CI checks are watched automatically** (Arnav, 29 Nov 2026: "Always auto check for these GitHub ci checks add this in rules"). After every push the session starts one background watch on the pull request's checks, which ends when the run does, and acts on the result. It never asks Arnav to say "check". A green run is still not a merge: merging needs Arnav's OK. A red run is read and compared with `main` first (E27, E28).
6. **Arnav can change the order at any point.** [`09-recommended-flow.md`](09-recommended-flow.md) is only guidance. Whatever Arnav says wins, and the session writes the change into the markdown before acting on it.

## Markdown first

The markdown files are the project's memory. Decisions are written down before code is written, and a new session must be able to pick up from the markdown alone.

| File | What it holds | Who writes it |
|---|---|---|
| [`README.md`](README.md) | Rules, sections, stack, sprint map, decisions | Changed only with Arnav's OK |
| [`sprints/`](sprints/README.md) (one page per sprint, **the only file per sprint** since 21 Nov) | What each sprint does in simple words, where it stands, its dependencies, its full plan (chunks and blocks), and at the end the walk: the briefing, Arnav's words, what was done | The plan part: only with Arnav's OK. "Where it stands" and the walk section: the session keeps them current |
| `01`–`07` | Short index pages for the phases (the originals are in `archive/`) | Changed only with Arnav's OK |
| **This file** (`08`) | How we work | Arnav |
| [`09-recommended-flow.md`](09-recommended-flow.md) | The recommended order, chunk by chunk, with each chunk's state | The session keeps the state column current |
| [`10-lessons-learned.md`](10-lessons-learned.md) | Every mistake made so far and the rule that stops it happening again | The session, every time something goes wrong |
| ~~`briefings/S0.md`, `briefings/S1.md`, …~~ | Retired 21 Nov 2026. Arnav: "There will be one MD per sprint. S02 is the main MD, and the same goes for later-on sprints." The S0–S2 notebooks moved into their sprint pages; the old files are in `archive/briefings-2026-11-21/` | — |
| The repo's `docs/` | ADRs, design, engine, AI, runbooks, sprint logs | The session, on every change |

**How a sprint's page grows (the walk section at the end of `sprints/Sxx-….md`, under "## The walk: briefing, Arnav's words, what was done", with `###` headings so the issue script never mistakes it for blocks):**
1. **The briefing or explanation:** written before talking to Arnav, in very simple terms.
2. **Arnav's words:** his decisions and directions, quoted, with the date.
3. **What was done after "go":** chunk by chunk, with links to the pull requests.
4. **Left open:** anything not done, and why.

## Lessons: reinforcement

- **Every session reads [`10-lessons-learned.md`](10-lessons-learned.md) at the start**, before anything else, and again before any risky step (a database change, a deploy, a push, deleting or moving files).
- **When anything goes wrong** (an error, a wrong guess, a rule broken, Arnav correcting the session), the session:
  1. stops;
  2. writes a new entry: what happened, why, and the rule from now on;
  3. then fixes the problem.
- A lesson is never deleted. If it stops applying, it is marked "retired" with the date and the reason.

## How every session starts

1. Read, in order:
   - this file;
   - [`10-lessons-learned.md`](10-lessons-learned.md);
   - [`09-recommended-flow.md`](09-recommended-flow.md);
   - the current sprint's page in `sprints/`, including the walk section at its end;
   - the repo's `CLAUDE.md` and `docs/sprints/PROGRESS.md`.
2. Say in one or two lines where we are: the sprint, the chunk, and what we're waiting for from Arnav.
   - **When a sprint starts, brief Arnav first** on the sprint's goal and what it will deliver, in a few plain lines, **before any question or any work** (Arnav, 21 Nov 2026: "before asking any question or before anything, brief me up on what the sprint's goal is and what it will deliver us").
   - **Every question is multiple choice, in everyday words:** no file or tool names in the question; one idea per question (lesson E21).
3. Wait for Arnav.

## The briefing, in simple terms (template)

It goes at the end of the sprint's page, under `## The walk: briefing, Arnav's words, what was done`, so each heading below is `###` there.

```
# Sx · <name> — briefing

## In one line
## What this sprint was meant to do (simple words)
## What was built (and where to see it)
## How it works (simple words, no jargon; the technical name in brackets)
## Flaws and loose ends (each with a recommended fix)
## What Arnav needs to decide or provide
## Recommended next step
## Arnav's words (filled in during the talk)
## Done after "go" (filled in while building)
## Left open
```
