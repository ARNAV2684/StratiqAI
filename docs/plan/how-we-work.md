# How we work

Back to the [master plan](README.md).

## Sessions

- **Main session.** Decides, reviews and merges. It owns `docs/sprints/PROGRESS.md`, the ADRs and the docs index. It is the only session that merges into `main`.
- **Section sessions (§1–§6).** Each works only on its own blocks, on its own branch. When two run at once, each gets its own git worktree, and two writers never touch the same files.
- **Subagents** follow the same rule: own branch or own folder, no merging, no pushing to `main`.

## GitHub

- **Milestones** are sprints (`S0 · Home base` … `W3 · Launch the site`).
- **Issues** are blocks. The title starts with the block ID (`S3.2.1 · …`). The body holds the block's text and its "Done when".
- **Labels** are the section (`§1`–`§6`, `main-session`) plus tags (`FE`, `BE`, `DB`, `DOC`, `DEC`, `SPIKE`, `OWNER`, `TEST`, `SEC`), and `blocked` or `awaiting-sign-off` when they apply.
- Issues for a sprint are created when that sprint starts: `node scripts/gh/create-sprint-issues.mjs S3`.
- The Project board (Backlog → This sprint → In progress → In review → Done) needs the `project` scope on the `gh` login. Until then, milestones and labels stand in for it.

## Branches, commits and pull requests

1. Branch from an up-to-date `main`: `s{sprint}-{chunk}-{slug}`, e.g. `s1-2-supabase-local`.
2. One commit per block, starting with the block ID: `S1.2.3: add RLS check script`.
3. Before pushing run `pnpm lint`, `pnpm typecheck` and `pnpm test`, plus `pnpm test:rls` and `pnpm test:e2e` where they apply.
4. One pull request per chunk, titled `S1.2 · Supabase local`. The template asks: each block done or blocked, how it was tested, "Docs updated?", "Secrets checked?", and `Closes #…` per finished block.
5. Review the diff. Big chunks get a second review by a reviewer subagent.
6. When CI is green, merge with a **merge commit** so each block keeps its commit. Delete the branch. Never merge on red CI.
7. Update `docs/sprints/PROGRESS.md`.

If CI can't run, run the same checks locally, paste the results into the PR, merge, and note it in PROGRESS.md.

## A blocked block never stops the work

When a block needs something only Arnav or the owner can give (an account, an approval, a sign-off, a deploy):

1. Prepare everything possible: code behind a flag, fixtures, drafts, checklists.
2. Label the issue `blocked` (or `awaiting-sign-off`) and record what is missing and who unblocks it, in the issue and in PROGRESS.md.
3. Move on.

## The sprint ritual

1. **Plan:** create the sprint's issues.
2. **Build:** chunk by chunk.
3. **Demo:** run the sprint's "Done when" list for real (command output, a Playwright run, or screenshots).
4. **Log:** write `docs/sprints/S{n}.md` from [`_template.md`](../sprints/_template.md), add a CHANGELOG entry, update PROGRESS.md, merge them by PR, and close the milestone (or leave only its blocked issues open).

## Decisions

- Locked decisions L1–L14 never change.
- Each open decision gets an ADR in `docs/decisions/`. Decisions taken without Arnav are marked "Provisional" until he confirms.
- A change to the plan is written in the sprint log under "Plan changes".
