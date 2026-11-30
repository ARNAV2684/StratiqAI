# How we work

Back to [process](README.md) · [Definition of done](definition-of-done.md) · [Master plan (copy)](../plan/README.md)

Rewritten on 19 Nov 2026 (stabilization ST1), after the overnight parallel run went off-plan. The short version of these rules is in [`CLAUDE.md`](../../CLAUDE.md).

> **Since 20 Nov 2026, the master plan's [`08-how-we-work-sprint-by-sprint.md`](../plan/08-how-we-work-sprint-by-sprint.md) comes first.** Read it, then [`10-lessons-learned.md`](../plan/10-lessons-learned.md). We walk the sprints in number order (S0, S1, S2 …), briefing the done ones and explaining the rest. Arnav controls the walk with two phrases: **"go"** (build what was just explained) and **"Move to the next sprint"**. Where this page and `08` differ, `08` wins. This page keeps the repo mechanics: GitHub, branches, commits, pull requests and blocked blocks.

## Who decides what

- **Arnav decides.** Every product decision, every `OWNER`, `DEC` or approval block, every ADR. A Claude session prepares the question, with a recommendation, and waits.
- **Claude never closes Arnav's blocks.** It may draft them. The issue stays open with `needs-arnav` until Arnav answers in chat, and the answer is quoted in the ADR or issue.
- **No ADR is written as decided on Arnav's behalf.** A new ADR starts as "Open" and becomes "Accepted" only with Arnav's answer and its date.
- **The owner (Anshuman)** answers only what Arnav doesn't know. Those blocks carry `needs-owner`.

## One session, one sprint at a time

- One Claude session (the main session) does the work, one sprint at a time, in master-plan order.
- **Nothing is built until Arnav says "go", and the next sprint starts only when he says "Move to the next sprint"** (`08`). At the end of a sprint the session writes the sprint log and gives Arnav a summary.
- No parallel lanes and no worktrees that write. Subagents may read and review; they never write to the repo, push or merge.
- Work ahead of the plan's order is not merged into `main`. If it already exists, it waits on a `parked/*` branch with its issues labelled `parked`, and its own sprint merges it.

## The plan

- The source of truth is Arnav's master-plan folder on his laptop (`C:\Users\arnav\Downloads\StratiqAI\master-plan\`) and the stabilization plan beside it.
- [`docs/plan/`](../plan/README.md) is a copy, refreshed with `pnpm docs:mirror-plan`. Never edit it directly.
- A change to the plan is agreed with Arnav, written in the source first, then mirrored.

## GitHub

- **Milestones** are sprints (`S0 · Home base` … `W3 · Launch the site`).
- **Issues** are blocks. The title starts with the block ID (`S3.2.1 · …`). The body holds the block's text and its "Done when". Issues for a sprint are created when that sprint starts: `node scripts/gh/create-sprint-issues.mjs S3`.
- **Labels:**
  - the section (`§1`–`§6`, `main-session`);
  - the tags (`FE`, `BE`, `DB`, `DOC`, `DEC`, `SPIKE`, `OWNER`, `TEST`, `SEC`);
  - and, when they apply: `blocked`, `needs-arnav`, `needs-owner`, `parked`, `stabilization`.
- **The Project board** is [StratiqAI V1](https://github.com/users/ARNAV2684/projects/2) (since 20 Nov 2026; private, linked to this repo). One card per issue, in five columns: Backlog → This sprint → In progress → In review → Done.
  - When a sprint starts in the walk, its issues move to **This sprint**. A block being built after "go" is **In progress**; its open pull request is **In review**.
  - GitHub moves a card to **Done** when its issue closes or its pull request merges.
  - `create-sprint-issues.mjs` puts new issues on the board, in Backlog. It needs the `project` scope on the `gh` login (`gh auth refresh -h github.com -s project`).

## Branches, commits and pull requests

1. Branch from an up-to-date `main`.
   - Plan work: `s{sprint}-{chunk}-{slug}`, e.g. `s3-5-emails`.
   - Stabilization work: `st{n}-{chunk}-{slug}`, e.g. `st1-a-how-we-work`.
2. One commit per block.
   - Plan work starts with the block ID: `S3.5.1: invite email template`.
   - Stabilization commits use a Conventional Commits type with the sprint as scope: `chore(st1): …`, `fix(st3): …`.
   - The commit-message hook enforces both.
3. Before pushing, run `pnpm format:check`, `pnpm lint`, `pnpm typecheck` and `pnpm test`, plus `pnpm test:rls` where it applies.
   - **The browser tests left CI on 30 Nov 2026** (Arnav: "Remove it from the flow as of now. I will do those browser tests"). Every chunk gives Arnav a numbered "Test it yourself" list, in everyday words, when it is shown and again in its pull request, covering sign-in and any shared flow it could break. Nothing merges until he has run it and said it's fine. The specs in `e2e/` stay, unchanged; `pnpm test:e2e` still runs them by hand.
4. One pull request per chunk. The template asks for:
   - each block, marked done or blocked;
   - how it was tested;
   - "Docs updated?" and "Secrets checked?";
   - `Closes #…` for each finished block.
5. When CI is green, the main session merges with a **merge commit**, so each block keeps its commit. It deletes the branch. Never merge on red CI.
6. Update [`docs/sprints/PROGRESS.md`](../sprints/PROGRESS.md).

If CI can't run, run the same checks locally, paste the results into the PR, merge, and note it in PROGRESS.md.

## A blocked block

When a block needs something only Arnav or the owner can give (an account, an approval, a sign-off, a deploy):

1. Prepare what can be prepared **within the current sprint** (drafts, checklists, code behind a flag).
2. Label the issue `blocked` plus `needs-arnav` or `needs-owner`. Record what is missing and who unblocks it, in the issue and in PROGRESS.md.
3. Tell Arnav in the sprint summary. Do not jump ahead to a later sprint to fill the time.

## The sprint ritual

1. **Approval:** Arnav says go.
2. **Plan:** create the sprint's issues; ask Arnav the sprint's questions first.
3. **Build:** chunk by chunk, each one merged on green CI.
4. **Demo:** run the sprint's "Done when" list for real (command output, a Playwright run, or screenshots).
5. **Log:** write `docs/sprints/S{n}.md` from [`_template.md`](../sprints/_template.md), add a CHANGELOG entry, update PROGRESS.md, merge them by PR, close the milestone (or leave only blocked issues open).
6. **Summary to Arnav,** then wait for "Move to the next sprint".
