# Definition of done

Back to [process](README.md) · [How we work](how-we-work.md)

## A block is done when

- [ ] The code does what the block's "Done when" says.
- [ ] It has tests: Vitest for units and golden numbers, Playwright for flows, SQL tests for RLS.
- [ ] Its docs are updated (the page the block names, plus any index that lists it).
- [ ] It runs locally with one command (`pnpm dev`), and `docs/runbooks/local-setup.md` is still accurate.
- [ ] No secrets are in the repo, the logs, the docs or the PR.
- [ ] New tables have RLS switched on, with policies and tests.
- [ ] It is one commit (or a few) starting with the block ID.
- [ ] **If it is an `OWNER`, `DEC` or approval block:** Arnav (or the owner, through Arnav) answered it in so many words, and the answer is quoted in the ADR or issue. A draft or a recommendation is not an answer.

A block is **not done** when:

- the code exists but its sprint hasn't come yet (it is `parked`);
- a library exists but nothing calls it;
- the "Done when" asks for evidence (screenshots, a sandbox run, a sign-off) that isn't there.

A block that can't be finished because something outside is missing is **blocked**, not done. Its issue carries `blocked` plus `needs-arnav` or `needs-owner`, says what is missing, and is listed in `docs/sprints/PROGRESS.md`.

## A chunk is done when

- [ ] Every block in it is done or blocked.
- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck` and `pnpm test` pass, plus RLS tests and Playwright where they apply.
- [ ] Its pull request is merged into `main` with green CI (or with local results pasted in when CI can't run).
- [ ] The branch is deleted and PROGRESS.md is updated.

## A sprint is done when

- [ ] Every chunk is merged.
- [ ] Every item of the sprint's "Done when" list has been demoed for real, with the evidence saved in the sprint log. Items that need the owner or an outside account are listed as blocked.
- [ ] `docs/sprints/S{n}.md` is written, CHANGELOG.md has an entry, and both are merged.
- [ ] The milestone is closed, or holds only blocked issues.
- [ ] Arnav has had the sprint summary. The next sprint waits for his approval.
