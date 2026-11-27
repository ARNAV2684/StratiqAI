> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/10-lessons-learned.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Lessons learned: mistakes not to repeat

Back to the [master plan](README.md) · how we work: [`08-how-we-work-sprint-by-sprint.md`](08-how-we-work-sprint-by-sprint.md)

**Every session reads this file first,** and again before any risky step: a database change, a push, a merge, a deploy, or deleting or moving files. When something goes wrong, the session stops, adds an entry here, then fixes the problem. Entries are never deleted. One that no longer applies is marked **Retired** with the date and the reason.

**Entry format:** `E##` · date · **what happened** · **why** · **the rule from now on**.

## Working with Arnav

| # | Date | What happened | Why | The rule from now on |
|---|---|---|---|---|
| E01 | 19 Nov | An unsupervised overnight run built many sprints at once in parallel lanes, out of order, and decided things that were Arnav's | Nobody had to wait for Arnav | One sprint at a time. Build only on "go"; move on only on "Move to the next sprint" ([08](08-how-we-work-sprint-by-sprint.md)) |
| E02 | 19 Nov | Big unsupervised runs left Arnav with no picture of what was built | Work went faster than Arnav could follow | Walk the sprints in order and brief each one, even finished ones. Write it in `briefings/Sx.md` (since 21 Nov: at the end of the sprint's own page in `sprints/`) |
| E03 | 19–20 Nov | The website and the app's look were designed without Arnav. He didn't like them | The look was treated as a technical task | Never decide a frontend look alone. Show it running, let Arnav direct, build exactly that |
| E04 | 19–20 Nov | Taking the "recommended option" during stabilization was close to being treated as Arnav's approval | A baseline was mistaken for a decision | A baseline is not an approval. Only Arnav's words in chat accept something; quote them in the markdown |
| E05 | 20 Nov | Arnav's own Nova frontend was called "the earlier vendors' work" and "reference only" | The repo's rules listed the folder among vendor folders, and nobody checked who built it | Before labelling anything (whose it is, why it exists), check its docs and dates, and ask Arnav when unsure |
| E06 | 20 Nov | Code and repo changes were nearly started in a session that was already too long | The session kept growing | Keep plan changes and code changes apart. Big code work starts in a fresh session that reads the markdown |
| E21 | 20 Nov | At S2's start, the three housekeeping questions were full of tool and file names (mirror-plan, PROGRESS.md, issue numbers, "git history"). Arnav: "Ask me these questions in a little simpler way, like I am not able to understand what you are asking." | The questions were written for an engineer, not for Arnav | Every question in everyday words: what happens and why it matters, one idea per question, short options. Technical names go in the briefing, not in the question |

## Environment and data

| # | Date | What happened | Why | The rule from now on |
|---|---|---|---|---|
| E07 | 19 Nov | Supabase was run in Docker on Arnav's machine for the app's database | "Local first" was read as "a local database" | Local means local **code**. The database is the cloud project StratiqAI. Docker Supabase is for CI only |
| E08 | 19 Nov | Keys from another Supabase project were used, so the app couldn't reach the right database | The key's project wasn't checked | Check every key belongs to project `ozwccwjbsytxbxsdtzmx` before using it; confirm with `/health` |
| E09 | 19 Nov | The health page showed the database "Down" because its root replied 401 to a public key | Any non-200 was read as down | A reply under 500 means the service is up. Health checks test reachability, not permission |
| E10 | 19 Nov | A database test failed because it counted every lead, including ones left by other tests | The test assumed an empty table | Tests count and clean only their own rows, identified by their own ids |
| E11 | 19 Nov | An email test failed because old local containers had no email templates | The local stack was stale | After template or config changes, restart the test stack. (Now CI only) |

## Git, secrets and safety

| # | Date | What happened | Why | The rule from now on |
|---|---|---|---|---|
| E12 | 19 Nov | gitleaks flagged a Supabase key written into a script | The key is "public", but the scanner's general rule caught it | No key in any repo file, public or not. Keys live in `..\.secrets\local.env` |
| E13 | 19 Nov | A fix was attempted by amending and force-pushing, and the push was refused | Rewriting history is forbidden | Never amend pushed commits or force-push. Fix forward with a new commit or a new branch |
| E14 | 19 Nov | A closed branch with the leaked key kept failing CI scans | CI fetches every branch's history | When a branch must go, delete it on the remote too, then re-run CI |
| E22 | 21 Nov | CI's gitleaks failed PR #392 on `ANSWER_KEY_SHA256 = '<64 hex>'` in the generated practice run: a fingerprint of the public answer-key file, not a secret. Its name contains "key" and the value looks random, so the "generic-api-key" rule fired. The local commit hook didn't catch it, and Docker was off, so gitleaks couldn't be run locally until Arnav started it | gitleaks only runs in CI, and a hash next to the word "key" looks like a key | Never name a hash, ID or fingerprint with key, token, secret, auth, api or password in it. Before pushing a branch that adds generated or copied files, run gitleaks locally on the branch (`docker run … gitleaks git --log-opts="main..<branch>" --redact`). A flagged commit never stays on the remote: rebuild the work on a fresh branch and delete the flagged one (E13, E14) |
| E15 | 19 Nov | The `stabilized` tag was moved locally by `git tag -f` | A forced tag command | Never force-move a tag. Restore from the remote if it happens |
| E16 | 19 Nov | A shell heredoc with an inline script was blocked by the safety check | The check misread part of it as a delete command | Write scripts to a scratchpad file and run the file |

## Repo tooling

| # | Date | What happened | Why | The rule from now on |
|---|---|---|---|---|
| E20 | 20 Nov | Refreshing the plan copy (PR #387) broke `scripts/gh/create-sprint-issues.mjs`. It read each sprint's blocks from the phase files `01`–`07`, which became short index pages on 20 Nov, so it answered "Sprint not found". Caught the same day by a dry run, before any sprint needed it | Before changing what `docs/plan/` holds, nobody searched the repo for code that reads those files | Before changing the shape of shared files (`docs/plan/`, configs, generated files), search the repo for everything that reads them and run each reader (a dry run is enough). Do the same after every plan restructure |

| E23 | 21 Nov | PR #395 replaced the app shell and failed CI: the signed-in tests (`e2e/app-auth.spec.ts`, CI only) still expected the old rooms, the old markers and a "Sign out" button the new shell had dropped | Those tests can't run on Arnav's laptop (they create logins), so nobody read them while the shell changed | Before changing the app shell, routes or landing page, read every CI-only spec that touches them and update it in the same PR; check the new shell keeps what they rely on (sign-out, `data-slot` markers) |
| E24 | 21 Nov | The local dev server rebuilt and reloaded pages in a loop: first when Nova's Tailwind 3 config was read through `@config`, then when the root layout imported the whole `@stratiq/ui/nova` barrel | The real cause, found 21 Nov after a clean restart still looped: Next 16 forwards browser console messages to the dev server, which writes them to `.next/dev/logs/next-development.log`; each write looked like a change, so every page load caused a rebuild and a reload. The `@config` and barrel fixes only helped by chance | `logging: { browserToTerminal: false }` in `apps/app/next.config.ts`. Tailwind themes stay as CSS (`@theme`), and server files import small, server-safe modules directly. After a frontend change, watch the dev log for a few seconds with a page open: it must stay quiet. Test a fix after a clean restart, not just a quiet minute |

| E25 | 21 Nov | To keep a stacked branch (P3 on P2) tidy, the session tried to rebase it and force-push; the safety check blocked it and nothing changed | Tidiness was put above the rule (E13) | A pushed branch is never rebased or force-pushed. To bring a fix into a stacked branch, merge the base branch into it (a merge commit), then push normally |

| E26 | 21 Nov | CI failed PRs #398 and #399: the speed check found the legal pages' text jumping (layout shift above 0.1) when Nova's font arrived. It passed on Arnav's laptop | The fonts came through `@fontsource` CSS with swap and no size-matched stand-in; long text re-wrapped when the font landed. A fast local machine loads the font before the first paint, so the shift only showed on CI's slower runner | Load a site's fonts through `next/font` (preloaded, with a size-matched fallback), never plain font CSS. Before pushing website changes, run the speed check on a production build (`E2E_WEB_PORT=<port> E2E_WEB_PROD=1`); note the config takes the port, not `E2E_WEB_URL` |
| E27 | 24–26 Nov | PR #402 (S4) failed CI on two older sign-in tests and the run hit the 25-minute limit. The session called it "a slow CI machine" from one run, re-ran it, and the same two tests failed again | A guess was reported as the likely cause without a baseline; one of the tests already used 49 of its 60 seconds on main | Never call a CI failure "slow" or "flaky" from one run. First compare with a fresh run of `main` on the same day (re-run its latest CI); only if `main` is slow too is it the machine. Tests that use most of their time limit get more time in their own fix |
| E28 | 27 Nov | PR #406 (S6 chunk B, connector code and docs only) failed CI on the same two sign-in tests as E27 (`app-auth.spec.ts`: the founder's route guards and the teammate invite). The baseline (E27) showed `main` itself failed on exactly those two tests that morning (run 45916733785, the S5 merge) and passed at 01:15; #405 and #407 passed the same hour | The two tests fail on and off on CI whatever the change; nobody had fixed them since E27 | When a PR fails **only** on those two tests and doesn't touch the app, sign-in or e2e code: check `main`'s latest runs, write the result down, re-run the failed job once, and merge only on green. Never merge on red. The tests' own fix is a separate piece of work for Arnav to schedule |
| E29 | 27 Nov | PR #409 (S6 chunk E) stayed red after its one re-run, on the same two sign-in tests. Checking `main` showed it red too: its runs after the #407 and #408 merges (45926805842, 45931276254) failed on exactly those two tests, though both PRs had passed on their branches. The tests now fail more often than they pass | E27 and E28 noted the two tests and moved on; nobody fixed them, so they got worse and `main` turned red unnoticed | After every merge, check `main`'s own CI run, not only the PR's. When `main` is red, stop merging and tell Arnav. Two tests failing on `main` again and again get their own fix before more merges (E27: more time, or the real cause), and that fix is Arnav's to schedule |

## Product rules

| # | Date | What happened | Why | The rule from now on |
|---|---|---|---|---|
| E17 | 19 Nov | A shared card used the wrong heading level, which broke the website's accessibility check | Shared components assumed one page layout | Shared components take their heading level as a setting; run the accessibility check on every page that uses them |
| E18 | 20 Nov | Nova's YC demo computes its numbers in the browser from a sample company | It was a demo | Screens and the AI never calculate. Every number comes from a saved engine run. Don't port demo maths |
| E19 | 18–19 Nov | Website copy promised things V1 doesn't do (SOC 2 dates, Plaid, Risk Radar) | It was copied from the old site | The site says only what V1 really does. Each claim is checked against the plan |
