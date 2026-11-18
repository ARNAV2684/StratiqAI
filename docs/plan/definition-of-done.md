# Definition of done

Back to the [master plan](README.md).

## A block is done when

- [ ] The code does what the block's "Done when" says.
- [ ] It has tests: Vitest for units and golden numbers, Playwright for flows, SQL tests for RLS.
- [ ] Its docs are updated (the page the block names, plus any index that lists it).
- [ ] It runs locally with one command (`pnpm dev`), and `docs/runbooks/local-setup.md` is still accurate.
- [ ] No secrets are in the repo, the logs, the docs or the PR.
- [ ] New tables have RLS switched on, with policies and tests.
- [ ] It is one commit (or a few) starting with the block ID.

A block that can't be finished because something outside is missing counts as **blocked**, not done: everything that can be prepared is merged, the issue carries the `blocked` label with what is missing and who provides it, and it is listed in `docs/sprints/PROGRESS.md`.

## A chunk is done when

- [ ] Every block in it is done or blocked.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass, plus RLS tests and Playwright where they apply.
- [ ] Its pull request is merged into `main` with green CI (or with local results pasted in when CI can't run).
- [ ] The branch is deleted and PROGRESS.md is updated.

## A sprint is done when

- [ ] Every chunk is merged.
- [ ] Every item of the sprint's "Done when" list has been demoed for real, with the evidence saved in the sprint log. Items that need the owner or an outside account are listed as blocked.
- [ ] `docs/sprints/S{n}.md` is written, CHANGELOG.md has an entry, and both are merged.
- [ ] The milestone is closed, or holds only blocked issues.
