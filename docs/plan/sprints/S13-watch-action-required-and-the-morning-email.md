> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S13-watch-action-required-and-the-morning-email.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S13 · Watch: Action required and the morning email

[Master plan](../README.md) · [All sprints](README.md) · previous: [S12](S12-memory-that-compounds-the-hero.md) · next: [S14](S14-hardening-and-trust.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

Watch: checks run every night and fill an "Action required" list (from Nova's Alerts), and one morning email tells the founder only what's new and important.

## Where it stands (3 Dec 2026)

**Resumed 3 Dec** in Wave 4 as stream **w4-s13** (Arnav: "Yes, start S13 now"). Chunks B, C, D and E are this stream's, one at a time, each on its own go. Chunk B (the morning email's design) is built on branch `s13-b-morning-email`, and Arnav approved the look on 3 Dec ("Looks right"). Next: local checks, a PR, his "Test it yourself" run and his merge yes. Chunks C, D and E wait for their own go.

### Before Wave 4 (30 Nov 2026)

Wave 1 stream **w1-s13** (planning only, on Arnav's 30 Nov go "Start all, but don't merge until I say so"). Arnav has had the short briefing and answered the catalogue's three questions. The plan is written chunk by chunk, A–H (walk section below). Chunk A, the check catalogue (`docs/engine/checks.md`), is merged (#428, `d70fbe1`, 30 Nov, on Arnav's "Yes, merge it"). **S13 is paused** (Arnav, 30 Nov: "Finish current piece, then pause"; he is focusing on S9, S10 and S11). Chunk B, the email template, has not started and waits until S13 resumes.

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S6](S06-live-stripe.md), [S7](S07-live-quickbooks.md), [S8](S08-engine-v1-one-set-of-numbers.md) |
| **Needs from outside** | Resend for email (set up in S3.5). |
| **Sprints that need this one** | [S14](S14-hardening-and-trust.md) |
| **Note** | Uses S12's morning brief wording when it exists. |

## The plan: goal, demo, chunks and blocks

**Goal:** after every nightly sync, fixed rules (no AI) fill an Action required list. Each morning, new High and Medium items go out in one email. The founder can dismiss an item with a reason, which is saved in the Decisions history.

**Done when (demo):**
1. On the practice company, the planted edge cases each produce the right item at the right priority.
2. The Action required page lists them by priority, each linking to its records.
3. The next morning's email contains only new High and Medium items and never repeats one.
4. A dismissal requires a reason and appears in the Decisions history.
5. Nothing on this page changes a number.

**Sections:** §5 (checks), §2 (screen), §3 (email). **Depends on:** S6, S7, S8; S12 for the AI-written brief.

### S13.1 · The checks (fixed rules)

| ID | Block | Done when |
|---|---|---|
| S13.1.1 | `BE` **High:** connection broken or data out of date; a data check failed (tie-out mismatch); an engine run failed | Test per rule |
| S13.1.2 | `BE` **Medium:** possible duplicate (same party, same amount, within 10 days); Stripe vs QuickBooks revenue differ by over 10% (names the annual-plan cause when it applies); growth rate capped; bank account to confirm; non-USD records left out | Test per rule |
| S13.1.3 | `BE` **Low:** over 10% of transactions uncategorised; an opening-balance setup entry; test-mode records ignored | Test per rule |
| S13.1.4 | `BE` Checks run after every nightly sync and after "Refresh now"; each rule versioned | Runs in the job chain |
| S13.1.5 | `DOC` Check catalogue: rule, priority, plain-English message, how to fix | `docs/engine/checks.md` |

### S13.2 · Action required list

| ID | Block | Done when |
|---|---|---|
| S13.2.1 | `DB` `action_items`: rule, priority, message, links to records, first seen, status (open / dismissed / resolved), reason, who | Migration + types |
| S13.2.2 | `BE` The same problem never creates a second open item; resolved items close themselves when the data is fixed | Tests |
| S13.2.3 | `FE` Action required page: sorted by priority, plain-English messages, "view records", "dismiss with a reason" | Matches the S2 spec |
| S13.2.4 | `FE` Bell count in the top bar; preview on Home | Works |
| S13.2.5 | `BE` A dismissal writes a decision event (S10) and a memory (S12) | Both rows exist |

### S13.3 · Morning email

| ID | Block | Done when |
|---|---|---|
| S13.3.1 | `BE` Daily job per company in its timezone: new High and Medium items only, never the same item twice, plus the morning brief (S12.6) | Test over three simulated days |
| S13.3.2 | `BE` Email template: short, plain English, deep links into the app | Preview renders |
| S13.3.3 | `FE` Notification settings: who receives it, on or off | Works |
| S13.3.4 | `BE` No email when there is nothing new (unless the founder opts in to a daily summary) | Test |

### S13.5 · From the competitor study

> Added 20 Nov 2026 on Arnav's word ("map everything", quoted in [S2.6](S02-the-frontend-nova-based-directed-by-arnav.md)). The look comes from S2.6.16 and S2.6.20. Source: [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md).

| ID | Block | Done when |
|---|---|---|
| S13.5.1 | `FE` Action cards on real items: priority pill, amount, why it matters, a suggested next step, one read-only button; the "3 need you · 1,281 fine" header (Hey Finance 02, Billow); extends S13.2.3 | Works on the planted edge cases |
| S13.5.2 | `BE` Good-news items (fixed rules, no AI) from S8.8.5; at most one per morning email (Fuelfinance 03) | A test per rule |
| S13.5.3 | `BE` Medium: customer concentration, when the top 3 customers pass an agreed share of MRR (Fuelfinance; uses S8.2.4) | Test; the threshold is in the check catalogue |
| S13.5.4 | `BE` Email layout from S2.6.20: one headline number, the runway date, one thing to watch, one button per item (Nume 07); extends S13.3.2 | Preview renders |
| S13.5.5 | `DEC` **Runway item: decided 20 Nov, yes, one item** (Arnav chose "Yes, one runway item (Recommended)"; L20). Metric-swing alerts stay after V1 | Written |
| S13.5.6 | `BE` Medium: projected runway moved by a month or more between two nightly runs (from the run diff S12.6.1 uses). The message names the month before and after and the biggest driver | Test on two runs with a planted change; never fires twice for the same move |

**Not in V1:** alerts on metric swings, Risk Radar. (A "runway moved by a month or more" item is in V1 since 20 Nov: S13.5.6, L20.)

## The walk: briefing, Arnav's words, what was done

### S13 · briefing (Wave 1, 30 Nov 2026)

**In one line:** nightly fixed rules (no AI) fill an "Action required" list by priority, and one morning email tells the founder only what's new and important.

**What this stream delivers in Wave 1 (planning only):** the plan on this page, chunk by chunk (Wave 2 rules and daily job, Wave 3 screens, Wave 4 dismissals, Wave 5 the brief in the email); the check catalogue (S13.1.5, a new `docs/engine/checks.md`); later, when a code slot is free, the morning email template on made-up data (S13.3.2, S13.5.4), its look directed by Arnav.

**Already settled (not asked again):** one runway item (S13.5.5, 20 Nov); "out of date" = a failed sync, a broken connection or no sync for 36 hours (S6.5.2); the over-10% revenue gap is a Medium item naming its cause (S13.1.2, S8.6.2, saved with every run since S8 chunk E).

**Needs from outside:** a real sending domain and the team inbox (left open in S3) before an email reaches a founder. The template doesn't need them.

### The chunks, in order (written 30 Nov on Arnav's "Yes, write the plan now")

Each chunk starts only on Arnav's go naming it, and is shown to him before the next one. The waves are the [parallel-work guide](../parallel-work-guide.md)'s.

| Chunk | Wave | Blocks | What it does, in simple words | Edits (and tokens) | Needs first | Arnav directs the look? |
|---|---|---|---|---|---|---|
| **A** · The check catalogue | 1 | S13.1.5 | One page listing every rule: when it fires, its priority, the message the founder reads, and how to fix it. The threshold for "a few customers" (S13.5.3) is written here | A new file `docs/engine/checks.md` | Nothing | No |
| **B** · The morning email's design | 1 (only on a free code slot) | S13.3.2, S13.5.4 | The email itself, on made-up numbers: one headline number, the runway date, one thing to watch, one button per item, links into the app. A preview you can open | `packages/email` | The main session's word that a code slot is free, and its OK to show the preview | **Yes** |
| **C** · The checks | 2 | S13.1.1, S13.1.2, S13.1.3, S13.5.2, S13.5.3 | The High, Medium and Low rules from A, plus the good-news items and "a few customers". They read a saved engine run and never change a number (demo 5). Each planted problem in the practice company makes the right item (demo 1) | A new folder `packages/jobs/src/checks` | S8 F merged (the good-news facts, S8.8.5); the top-3 customer share added to the engine (S10 owns it in Wave 2) | No |
| **D** · The list, and when checks run | 2 | S13.2.1, S13.2.2, S13.1.4 | The `action_items` table; the same problem never opens a second item, and an item closes itself when the data is fixed; checks run after every nightly sync and every "Refresh now", each rule with its version | `action_items` (**database token, turn 4**); `packages/jobs/src/index.ts` (**jobs token**) | C; S10's and S11's database turns done | No |
| **E** · The daily email job | 2 | S13.3.1 (without the brief), S13.3.4 | One email per company each morning in its own time zone: new High and Medium items only, never the same one twice (tested over three pretend days); no email when nothing is new | `packages/jobs/src/functions` (not `engine.ts`), `packages/email` | B and D; a real sending domain and the team inbox before it reaches a founder | No |
| **F** · The screens | 3 (screen turn 3) | S13.2.3, S13.2.4, S13.5.1, S13.3.3 | The Action required page sorted by priority, with "view records" and "dismiss with a reason" (demo 2); the bell count and the Home preview; the action cards ("3 need you · 1,281 fine"); notification settings | `apps/app`, `packages/ui` (one screen stream at a time) | D; S9's shell, Home and drill-down; S11's and S10's screen turns done | **Yes** |
| **G** · Dismissals | 4 | S13.2.5 | A dismissal needs a reason and writes a decision event and a memory (demo 4) | Its own files in `packages/jobs` and `apps/app` | F; S10's decision events; S12's `memories` table | Yes (the reason box) |
| **H** · Nova's brief in the email, and "runway moved" | 5 | S13.3.1 (the brief), S13.5.6 | The morning brief (S12.6) added to the email (demo 3); a Medium item when projected runway moves by a month or more between two nightly runs, naming the months and the biggest driver, never twice for the same move | `packages/jobs/src/checks`, `packages/email` | S12.6 (the brief and the run-to-run diff) | Yes (the brief's place in the email) |

**Every block placed (lesson E31):** S13.1.1–S13.1.3 → C · S13.1.4 → D · S13.1.5 → A · S13.2.1–S13.2.2 → D · S13.2.3–S13.2.4 → F · S13.2.5 → G · S13.3.1 → E, then H · S13.3.2 → B · S13.3.3 → F · S13.3.4 → E · S13.5.1 → F · S13.5.2–S13.5.3 → C · S13.5.4 → B · S13.5.5 → already decided (20 Nov) · S13.5.6 → H. Twenty blocks, none left out.

**The demo, by chunk:** 1 → C · 2 → F · 3 → E and H · 4 → G · 5 → C (tested), and checked again at the end.

### Arnav's words

- 30 Nov, Arnav, ticking "S13 · Plan" (relayed by the Wave 1 main session): "Start all, but don't merge until I say so."
- 30 Nov, Arnav, multiple choice, after the briefing:
  - the possible double refund (rules.md §14, left to S13 by S8 chunk D): **"Medium (Recommended)"**, the same level as a possible duplicate; it goes in the morning email;
  - customer concentration (S13.5.3): **"Top 3 bring in over half (Recommended)"**: a Medium item when the three largest customers pass 50% of MRR. The engine saves the top 1 and top 5 shares today (rules.md §6), so a top-3 share has to be added to the engine in Wave 2;
  - cash already below zero ("Out of cash now", S8 chunk D): **"High (Recommended)"**.
- 30 Nov, Arnav, multiple choice, the go on the plan: **"Yes, write the plan now"**.
- 30 Nov, Arnav, multiple choice, after seeing the plan: **"Yes, start chunk A"** (the check catalogue).
- 30 Nov, Arnav, while chunk A was being written: "Go as per brief just wait before merging but complete all the steps which are there before merging. I complete all the steps of each and everything. I just have to click Merge, and everything pushes to GitHub." (Read as: finish chunk A up to a green pull request with `main` merged in and the CHANGELOG and PROGRESS lines added, then stop for his merge yes. Chunk B still waits for a free code slot.)

### Done after "go"

- **30 Nov, the plan on this page** (on "Yes, write the plan now"): chunks A–H above, every block placed. Planning text only.
- **30 Nov, chunk A · the check catalogue** (S13.1.5, on "Yes, start chunk A"; branch `s13-a-check-catalogue`, worktree `stratiqai-v1-s13`): a new `docs/engine/checks.md`, version `checks 2026.11.30-1`. Seventeen rules, each with its block, what it reads, when it fires, its "same problem" key (one open item per problem), the founder's message, how to fix it, what "view records" opens and when it closes itself:
  - **High** (always in the email): connection broken, data out of date (36 hours), data check failed, engine run failed, out of cash now;
  - **Medium** (in the email): possible duplicate, possible double refund, revenue gap over 10% (with its reason), growth capped, bank account to confirm, non-USD left out, customer concentration (top 3 over half), runway moved;
  - **Low** (list only): uncategorised over 10%, setup entry, test-mode records ignored;
  - **Good news:** at most one per email; its exact triggers wait for S8 chunk F's facts.
  - It also lists what is *not* an item (short history, our MRR against Stripe's, weekly prices, older months) and five small choices made while writing it, each Arnav's to change: two connection rules per source; only the latest finished month for the revenue gap and uncategorised share; Base only for "growth capped"; "runway moved" doesn't close itself; every Medium in the email, no Low.
  - Checked against `rules.md`, `differences.md` and the metric pages; fixes from that check: the duplicate message covers money in as well as out, "growth capped" covers a falling rate, and month-based items close when a newer month finishes.
  - Arnav's word (30 Nov): finish every step before the merge, then stop for his yes.
  - Local checks green (format; lint, typecheck and tests 33 of 33 at concurrency 2; scripts 59 of 59). PR [#428](https://github.com/ARNAV2684/StratiqAI/pull/428). First CI run (46310248205) red before any test ran: GitHub's runner couldn't start the throwaway database ("failed to bind host port 0.0.0.0:54322: address already in use"). The PR changes only four docs files, and `main`'s run 46307444880 had passed the same step 30 minutes before (E27, E28). The failed job was re-run once, and it passed (attempt 2, 16 min 47 s). `main` is still `c06d27f`, so the branch is up to date. Waiting for Arnav's yes to merge; the main session merges.
  - 30 Nov, Arnav, multiple choice, on #428: **"Yes, merge it"**. Passed to the Wave 1 main session, which runs the merges one at a time.
  - 30 Nov: `main` moved first (S8 chunk F, #430, `1bf3d1e`). `main` merged into the branch with a merge commit; `PROGRESS.md` resolved by keeping both sides (S8's row from `main`, S13's rows from here). The diff still lists only S13's 4 files.
  - 30 Nov: `main` moved again (S8 close, #432, `a5d1b73`); merged in the same way. CI green (run 46385128907); mergeable, no conflicts.
  - 30 Nov: **#428 merged** by the Wave 1 main session as `d70fbe1`, on Arnav's "Yes, merge it" (30 Nov, multiple choice).
  - 30 Nov, Arnav, multiple choice: **"Finish current piece, then pause"**. He is focusing on S9, S10 and S11. S13 stops after chunk A; the worktree `stratiqai-v1-s13` and branch `s13-a-check-catalogue` stay as they are.

### Left open

- **S13 is paused** (Arnav, 30 Nov). Chunk B, the morning email template (S13.3.2, S13.5.4), has not started and waits until Arnav resumes S13. Chunks C–H follow it in Waves 2–5 as planned.

- The top-3 customer share is not in the engine yet (rules.md §6 has top 1 and top 5). It is engine work for Wave 2, in a folder S13 doesn't own (S10 owns `packages/engine` then): the Wave 2 main session places it.
- A real sending domain and the team inbox (S3) before any email reaches a founder.
- `docs/engine/README.md` doesn't link the new catalogue yet: S13 may not edit existing `docs/engine` files in Wave 1, so the index line is for the main session (or S8 F, which owns those files).
- The good-news triggers (S13.5.2) are set when S8 chunk F's good-news facts (S8.8.5) are merged, with Arnav.

### S13 · Wave 4 briefing (3 Dec 2026, stream w4-s13)

Arnav resumed S13 in the Wave 4 coordinator session: **"Yes, start S13 now"** (asked on its own; it opens this stream only). Each chunk below still needs its own go, asked on its own (E40, E42).

**In one line:** after every sync, fixed rules (no AI) read the newest saved engine run and fill an "Action required" list; each morning one short email tells the founder only what's new and important.

**What this stream delivers in Wave 4 (chunks B → C → D → E, one at a time):**
- **B · the morning email's design** (S13.3.2, S13.5.4), on made-up numbers: one headline number, the runway date, one thing to watch, one button per item, links into the app. Arnav directs the look. Checked 3 Dec: B never started; `packages/email` on `main` (`dad61e2`) holds only the welcome, invite, password-reset and the two lead emails. The existing preview page (`/design/emails`) lists every template by itself.
- **C · the checks** (S13.1.1–S13.1.3, S13.5.2, S13.5.3): the High, Medium and Low rules from the catalogue, the good-news item and "a few customers" (top 3 over half of MRR). The engine's top-3 share is a file call to the coordinator.
- **D · the list and when checks run** (S13.2.1, S13.2.2, S13.1.4): the `action_items` table (database token), no second open item for the same problem, items closing themselves, checks after every sync and every "Refresh now" (jobs token).
- **E · the daily email job without the brief** (S13.3.1, S13.3.4): one email per company each morning in its time zone, only new High and Medium items, never twice, none when nothing is new. Test addresses only until the real sending domain and team inbox exist.
- Not in this stream: F (the screens), G (dismissals), H (Nova's brief and "runway moved", Wave 5).

**Arnav's words (3 Dec, multiple choice, asked on its own after the briefing):** **"Yes, start chunk B"**. Worktree `stratiqai-v1-w4s13b`, branch `s13-b-morning-email`, cut from `main` `dad61e2`.

**Chunk B · the morning email's design (3 Dec):**
- Built test-first in `packages/email`: a new `morning` template (`src/templates/morning.tsx`), 11 tests (`morning.test.ts`), and a made-up sample in the catalogue (Example Robotics), commit `1a00d3a`. It shows:
  - the date, "Your morning at {company}" and the greeting;
  - one headline number with the runway date under it;
  - "One thing to watch" (the first new item) with its own button;
  - "Also new today" (the rest), each with a High or Medium tag and its own button ("View records" unless the item names its own);
  - at most one good-news line;
  - "Open StratiqAI", a link to email settings, and the StratiqAI team's sign-off.
- It places only the words and figures it is given (rule 6): the daily job (chunk E) fills it from the saved run and the open items. Runway has three kinds, kept apart (E58): a month, "lasts past {month}, the end of our forecast", and "no runway date yet". When nothing is new (the daily summary a founder can opt in to): "Nothing new needs you today." Nova's status colours were converted from oklch to hex (email apps ignore oklch).
- The subject counts the new items: "Your morning at Example Robotics: 3 things need you" (or "1 thing needs you", "nothing new needs you").
- Preview shown to Arnav as two files: a normal morning, and one with nothing new. Rendered on this laptop, with no dev server and nothing sent.
- **Arnav's words (3 Dec, multiple choice, after the preview):**
  - the big number: **"Cash in the bank (Recommended)"**;
  - who signs it: **"The StratiqAI team (Recommended)"**;
  - the look: **"Looks right"**.
- On the coordinator's file call (3 Dec): one "sent by" line for the new email on the app's email preview page, and one row in the email catalogue (`docs/runbooks/emails.md`), commit `2faf1ff`. `main` (`1d9548b`, #468) merged in by a merge commit. Local checks green: format; lint and typecheck 24 of 24; tests 12 of 12 packages; scripts 69 of 69.

**Chunk B · Test it yourself** (nothing is sent; the page uses no paid service):
1. Start the app as usual and open `localhost:3000/design/emails`. No sign-in is needed.
2. Find the email titled "Your morning at Example Robotics: 3 things need you". Its "sent by" line says "The daily job, each morning in the company's time zone".
3. At its top you see "Thursday, December 3", "Your morning at Example Robotics" and "Good morning, Sam.".
4. In the grey box: "AVAILABLE CASH", the big number $412,380.17, and "Your money lasts until August 2027." under it.
5. Under "ONE THING TO WATCH": a red "High" tag, "Stripe isn't connected", the message, and a blue-outlined "Reconnect Stripe" button.
6. Under "ALSO NEW TODAY": two amber "Medium" items (a possible duplicate payment, and a few customers bringing in most of the MRR), each with a "View records" button.
7. A green "GOOD NEWS" box: "Example Hosting fell $310.00 in November." with a "See it" link.
8. At the bottom: a blue "Open StratiqAI" button, a line with an "email settings" link, "The StratiqAI team", and the small grey footer line.
9. The other five emails (invite, password reset, welcome, lead alert, lead thank-you) still show on the same page, unchanged.
10. Sign in and sign out once, as usual. Nothing there changed; this just checks it still works.

- PR [#469](https://github.com/ARNAV2684/StratiqAI/pull/469), head `f557ab6`. CI green (run 47110602351, "pass" in 3m16s).
- **Arnav, multiple choice (3 Dec), on who runs the list: "You run it (Recommended)".** The stream ran it on its own dev server: port 3007, from this worktree, with the Anthropic, ElevenLabs and Resend keys blank (E83). No email could be sent, and no paid call was made.
  - Steps 1–9 pass. The sender line, the date and greeting, $412,380.17 with "Your money lasts until August 2027.", the red High item with "Reconnect Stripe", the two amber Medium items with "View records", the green good-news box, the bottom button, the settings link, the sign-off and the footer all show as listed. The other five emails are unchanged. No console errors, and the server log is clean.
  - Step 10, in part: signed out, `/command` sends you to the sign-in page, and the sign-in page loads. Signing in wasn't run: it would need a real login on the cloud database, and no such test login exists for this. This chunk changes nothing in sign-in.
  - The server was stopped after the run; its leftover child process on 3007 (in this worktree) was ended, and the port is free (E79).
- **Arnav, multiple choice (3 Dec), asked on its own: "Yes, merge it".** Passed to the Wave 4 coordinator with #469 and head `f557ab6` (`main` `1d9548b` already merged in). The coordinator merges.
- **#469 merged (3 Dec)** by the Wave 4 coordinator as `81fc774`, pinned to `f557ab6`. **Chunk B is done.**

**Chunk C · the checks (S13.1.1–S13.1.3, S13.5.2, S13.5.3).** Arnav (3 Dec), asked on its own after chunk B: **"Yes, start chunk C"**. Worktree `stratiqai-v1-w4s13c`, branch `s13-c-checks`, cut from `main` `1d9548b` (CI green, run 47109683663).
- Found while reading: the runs don't save two figures the catalogue needs, the top-3 customer share and the count of Stripe test-mode records a live company leaves out. Asked the coordinator for a file call to add both to the engine, the way S8 F added rows. The names and dates behind a flagged pair live in the books (the rows' source IDs), not in the run; chunk D's loader reads them for the messages.
- **Arnav, multiple choice (3 Dec), the good-news triggers (left open in the catalogue until S8 F's facts existed):**
  - which one when there are several: **"The biggest one (Recommended)"**, the largest dollar move of the latest month, any kind;
  - small moves: **"Only 10% or more (Recommended)"**. A plan or cost must move by at least 10% against the month before; a year paid upfront always counts.
- **What was built:**
  - **The checks** (commit `5097f52`): every rule of the catalogue except `runway_moved` (Wave 5), one function each, in `packages/jobs/src/checks`.
    - They read the saved run's rows, the connections' sync status and the names and dates behind flagged rows. They return findings, each with: rule and version, priority, "same problem" key, message, how to fix it, what "View records" opens, and whether it goes in the email.
    - They never change a number (demo 5, tested).
  - **The catalogue** (commit `cf020b9`, `checks 2026.12.03-1`):
    - the good-news triggers above;
    - three messages reworded to use only what the run saves: non-USD names its two counts apart, uncategorised uses the saved share, and good news names the vendor;
    - two new written-down choices: "days apart" is the calendar days between the two dates shown, and a first load isn't out of date until 36 hours after connecting.
  - **The engine** (on the coordinator's file call: "granted, in your chunk C PR"; commit `43298c5`):
    - two new saved rows, `top3_concentration` and `test_mode_records`. No existing number changes, so the rules version stays `2026.11.29-1`;
    - the independent answer key works both out from the raw files: 26 rows added, none changed, 2,379 in all;
    - practice run, metric map and metric pages regenerated.
  - **Two end-to-end tests** (commit `a85e308`):
    - "a few customers" on the answer key's November 2026 top three (5,116 bp);
    - the practice company run as a live company through the engine: 429 test-mode records left out, counted by hand from the raw files (12 + 208 + 209).
  - Tests: 28 checks tests. Every expected figure is quoted from the answer key or `practice-company.md` (E52, E53). Moving the latest month (E54) raises and then closes the November 2025 annual-plan gap and the January 2026 uncategorised share.
- **Demo 1 on the practice company** (the list the checks raise, as of 19 Nov 2026):
  - Medium, in the email: "Juniper Bio, Forge Mobility and Granite Fintech bring in 51.1% of your MRR."
  - Medium, in the email: "2 lines in QuickBooks and 1 Stripe invoice in EUR are left out of your numbers."
  - Medium, in the email: "Two payments to Brightline Media of $6,000.00, 9 days apart (May 7, 2026 and May 16, 2026)."
  - Low: "Your books start with an opening-balance entry on November 1, 2024."
  - Good news: "Spending with Cedar & Pine Legal fell $3,500.00 in October 2026."
  - The look-alike pair 12 days apart (Cedar & Pine Legal, July 2026) raises nothing, as planted.
- Local checks green: format; lint and typecheck 24 of 24; tests 12 of 12 packages, golden tests included; scripts 69 of 69. `main` `81adf3e` merged in by a merge commit (`9ed7fde`).

- **For chunk D (3 Dec, from the coordinator):** Arnav chose "Whoever is ready first (Recommended)" for the database token. S12's memory store takes it first; D gets it after S12 A's table is applied and merged. D's database test starts at `0023` or later and takes that table's types in.

**Chunk C · Test it yourself** (backend only: no new screen yet, nothing sent, no paid service). The checks show on screen in chunk F; this list checks that nothing on screen moved:
1. Start the app as usual and open the practice tour's Revenue room.
2. MRR, the top customer's share and the top five's share show the same figures as before this change. The engine only added two new saved figures; no existing one moved.
3. Open Cash & runway. Cash today and the runway month are the same as before.
4. Open the email preview page (`/design/emails`). The morning email from chunk B still shows as before.
5. Sign in and sign out once, as usual.

- PR [#472](https://github.com/ARNAV2684/StratiqAI/pull/472), head `f81acd4`. The coordinator read the engine diff: "within the grant".
- **Arnav, multiple choice (3 Dec), on who runs the list: "You run it (Recommended)".** The stream ran it on its own dev server: port 3007, from this worktree, with the Anthropic, ElevenLabs and Resend keys blank (E83). Memory was cleared with the coordinator first. Nothing was sent, and no paid call was made. "Before" is `main`'s answer key (`81adf3e`):
  - Steps 1–2 pass (practice tour, `/design/app/revenue`):
    - MRR $20,800 for October 2026, and $17,200 for November so far;
    - top customer concentration 16.8% (answer key 1,683 bp);
    - all as before.
    - This page shows only the top customer's share, not the top five's. The top five's share in the answer key is unchanged (October 5,962 bp, November 7,209 bp): no existing row moved.
  - Step 3 passes (Cash Forecast): cash today $736,461; base case November 2027; worst July 2027; best "Lasts 24+ months". Same as the answer key.
  - Step 4 passes: the morning email is listed with its sender line and $412,380.17. All six emails show.
  - Step 5, in part: signed out, `/command` sends you to the sign-in page, and the sign-in page loads. Signing in wasn't run: no test login exists for this, and this chunk changes nothing in sign-in.
  - The server log is clean. Nova's voice answered 204 (no key, so no call). The browser showed only hot-reload connection notices from an earlier page load.
  - The server was stopped. Its leftover child on 3007 (in this worktree) was ended, and the port is free (E79).
- CI green on `f81acd4` (run 47115416453, "pass" in 4m13s).
- **Arnav, multiple choice (3 Dec), asked on its own: "Yes, merge it".** Passed to the Wave 4 coordinator with #472 and head `f81acd4` (`main` `81adf3e` already merged in). The coordinator merges.
- `main` moved to `24aae95` (#471) before the merge.
  - It was taken in by merge commit `1b95653`. Only CHANGELOG and PROGRESS clashed, and both sides were kept.
  - The local checks were green again, and so was CI (run 47117187736, "pass" in 3m21s).
  - No code of chunk C's changed, so the test run stands.
- **#472 merged (3 Dec)** by the Wave 4 coordinator as `88a5082`, pinned to `1b95653`, on Arnav's yes given in the coordinator's session. **Chunk C is done.**

**Chunk D · briefing (3 Dec): the list, and when checks run** (S13.2.1, S13.2.2, S13.1.4).
- **What it delivers:** chunk C's checks start running on their own, and what they find is kept as a list. This is the list the Action required page (chunk F) and the morning email (chunk E) will read.
- **How:**
  - **The list.** A new `action_items` table keeps, per item: the rule, its priority, the message, the records it points to, when it was first seen, its state (open, dismissed or resolved), and the reason and who for a dismissal. Only the server writes to it. A company's members can read their own company's items and nothing else, with database tests for both.
  - **No doubles.** The same problem never opens a second item while one is open or dismissed (the catalogue's "same problem" key). The database itself refuses a second open one too.
  - **Closing itself.** When the next run no longer finds a problem, its item closes as resolved. "Runway moved" is the exception, by the catalogue, and it is Wave 5's anyway.
  - **When checks run.** After every engine run: the nightly sync, "Refresh now" and data changes all end in one. A failed run raises "engine run failed". The checks only read the saved run, so they never change a number.
  - **The names and dates** a message needs (who, which days) are read from the books, by the rows' IDs.
- **Order:**
  1. First everything but the database: the code that compares today's findings with the list (what opens, what stays, what closes), the loader for names and dates, and the step after each engine run. All tested with a stand-in for the table.
  2. Then the table itself, once the database turn passes from S12 to S13: the migration, its database tests in CI, and the cloud apply. The apply needs your own yes, asked on its own.
  3. The step after each engine run touches the jobs list, so the coordinator is asked first.
- **What you decide:** nothing new. The catalogue already settled every rule's "same problem" and "closes itself". A question comes to you only if the work turns one up.
- **Test it yourself:** mostly behind the scenes. The list adds a short check that nothing on screen moved, plus, after the cloud apply, a look at the new table's rows.
- **Arnav, multiple choice (3 Dec), asked on its own: "Yes, start chunk D".** The worktree is cut from `main` `88a5082` once the coordinator confirms its CI is green.
- Cut: worktree `stratiqai-v1-w4s13d`, branch `s13-d-action-list`, from `88a5082` (CI green, run 47117901461, read by the coordinator).
- **Arnav, multiple choice (3 Dec), a question the work turned up (a dismissed item whose problem goes away and later comes back): "Close it, then a new one (Recommended)".**
  - The dismissal holds while the problem lasts.
  - When the problem goes away, the item closes as resolved, keeping its reason and who.
  - If the same problem comes back later, it opens as a new item.
- **Found while designing:** a failed sync never starts an engine run, so after-run checks alone would never raise "connection broken" or "data out of date".
  - D also runs the two connection rules after every sync ends, failed or not.
  - "No sync for 36 hours" when no sync runs at all needs a clock: chunk E's daily job runs those two rules before each morning email.
- **How a run reaches the checks** (the coordinator's conditions, 3 Dec):
  - After a run that succeeded, every rule runs on that run's own ID, taken from the event (never "the latest run").
  - After a failed run, or one that couldn't be saved, only "engine run failed" runs, and only its own items can open or close.
  - Refresh now and the nightly sync reach the checks the same way, through the engine run, with a test for each.
- **Built so far (3 Dec), before the database turn:**
  - `4377ed1` (S13.2.2) compares today's findings with the list: what opens, what stays and what closes.
  - `b34a107` (S13.1.4) adds the loader, the job logic and the database reads.
  - 61 checks tests pass.
    - On the practice company's real run, the loader finds Brightline Media, May 7 and May 16, 2026, money out, EUR and November 1, 2024 from the books, and the five items of demo 1 open.
    - A second identical run opens none.
  - The coordinator granted the jobs-list lines and the `./action-items` export line (3 Dec). The table, its store and the job's wiring wait for the database turn after S12's #473.
- **The database turn (3 Dec):** #473 merged as `158c9cc`, and the coordinator handed over the database token. `158c9cc` was merged in as `6d97916`, with git's default merge message, as earlier merges have (the coordinator: not an E64 slip).
  - `c776d8b` (S13.2.1): the `action_items` table, pgTAP 0023 (30 tests) and one row per company appended in 0011.
    - The rules the database holds:
      - one live item per problem;
      - status only moves forward, and a resolved item never changes;
      - a dismissal is kept as it was made;
      - an item points only at its own company's runs.
    - Only the server's key writes, and it never deletes. Members read their own company's items; staff only with break-glass.
    - The audit log records each item raised, dismissed and resolved, never its words.
    - E69: the only new function is in `private` and isn't `security definer`.
  - `4e80c38` (S13.2.1): the store in `@stratiq/db/action-items`, the `action_items` types block and the export line.
  - `db5506e` (S13.1.4): the checks job `action-required-checks`, following Inngest's `function.finished` for the engine run and both syncs. A test pins those IDs to the functions' own. It's registered in the jobs list.
  - Single packages: db and jobs typecheck and lint clean; tests 8 of 8 (store) and 136 of 136 (jobs). pgTAP runs only in CI.
- **PR [#475](https://github.com/ARNAV2684/StratiqAI/pull/475)**, head `7810015`. The full local chain was green, and the coordinator read the migration first ("it passes").
  - CI green: run 47123447058, "pass" in 3m25s. Database tests: "0023_action_items.test.sql ... ok", "Files=19, Tests=450", "Result: PASS".
- **Arnav, multiple choice (3 Dec), asked on its own: "Yes, apply it".**
  - E69 was checked again just before: the only new function is in `private` and isn't `security definer`.
  - Applied to the cloud (StratiqAI, `ozwccwjbsytxbxsdtzmx`) as `20261203141440_action_items`.
  - Security advisors before and after: the same three server-only INFO notes and two sign-in warnings; nothing new.
  - Performance: one new INFO, the `dismissed_by` link has no index of its own (dismissals are rare; no WARN). Three unused-index notes on the new, empty table.
    - **For chunk G** (the coordinator, 3 Dec): the covering index for `dismissed_by` comes with chunk G, the chunk that writes it.
    - Four other unindexed-link INFO notes on other tables aren't S13's. The coordinator logged them as its own backlog item.
  - The cloud's generated types match the hand-typed block. The only difference is the generator's newer form (`NonNullable<Json>`, `ComputedFields`), which it writes for every table and which the repo's file doesn't use.
  - The migration file was renamed to the cloud's timestamp, and the runbook gained its row.
  - After the rename, the local chain was green again, and so was CI on `8cf9a5a` (run 47125170510, "pass" in 3m59s; "0023_action_items.test.sql ... ok", "Files=19, Tests=450", "Result: PASS").

**Chunk D · Test it yourself** (backend only: no new screen yet, nothing sent, no paid service). The Action required page is chunk F; this list checks that nothing on screen moved and that the table is there:
1. Start the app as usual and open the practice tour's Command Center and Revenue room. They look the same as before.
2. Open Cash Forecast. Cash today and the runway month are the same as before.
3. In the Supabase dashboard (project StratiqAI), open the Table Editor. A new table `action_items` is there, empty, with its lock (RLS) on.
4. Sign in and sign out once, as usual.

- **Arnav, multiple choice (3 Dec), on who runs the list: "You run it (Recommended)".** The stream ran it on its own dev server: port 3007, from this worktree, with the Anthropic, ElevenLabs and Resend keys blank (E83). Nothing was sent, and no paid call was made. "Before" is chunk C's run above:
  - Step 1 passes: the Command Center says "Your money lasts until November 2027", 13 months, $736,461. The Revenue room shows MRR $20,800 (October) and $17,200 (November so far), and top customer 16.8%. All as before.
  - Step 2 passes: cash today $736,461; base case November 2027; worst July 2027; best "Lasts 24+ months". As before.
  - Step 3 passes, read with a read-only query on the cloud instead of the Table Editor: `action_items` has 0 rows, RLS on, one policy; grants are select for members, and select, insert and update for the server's key.
  - Step 4, in part: signed out, `/command` sends you to the sign-in page, and the sign-in page loads. Signing in wasn't run: no test login exists for this, and this chunk changes nothing in sign-in.
  - The server log is clean. Nova's voice answered 204 (no key, so no call).
  - The server was stopped. Its leftover child on 3007 (in this worktree) was ended, and the port is free (E79).
- The page record was pushed as `a594c8f`. CI green: run 47126858558, "pass" in 5m13s; "0023_action_items.test.sql ... ok", "Files=19, Tests=450", "Result: PASS".
- **Arnav, multiple choice (3 Dec), asked on its own, told plainly that step 4 was only partly run and that this is fine for D since the list has no screen yet: "Yes, merge it".** Passed to the Wave 4 coordinator with #475, head `a594c8f` and the CI line.
- **#475 merged (3 Dec)** by the Wave 4 coordinator as `4dbb183`, pinned to `a594c8f`, on Arnav's yes given in the coordinator's session ("Yes, merge it (Recommended)"). The database and jobs tokens went back to the coordinator. **Chunk D is done.** Chunk E waits for Arnav's own go.

**Chunk E · briefing (4 Dec): the daily email job** (S13.3.1 without the brief, S13.3.4).
- **What it delivers:** each morning, in the company's own time zone, one email per company with its new High and Medium items from the list (chunk D), the headline number and the runway date from the saved run (rule 6). An item is never emailed twice. When nothing is new, no email goes out.
- **How:**
  - **Once an hour,** a job finds the companies where it is now the morning hour in their own time zone (`companies.timezone`), and starts one email per company and day. Inngest refuses a second start for the same company and day.
  - **Just before each email,** the two connection rules run, so "no sync for 36 hours" is caught even when no sync ran at all (from chunk D).
  - **What goes in:** open High and Medium items marked for the email (`in_email`) and not yet emailed. The headline (available cash) and the runway come from the company's newest good saved run. The email works nothing out itself.
  - **Never twice:** after a send succeeds, each item in it is stamped `emailed_at`. Only the server writes that, and the item's words never change.
  - **Nothing new:** no email. The founder's "daily summary anyway" switch belongs to the notification settings screen (S13.3.3, chunk F); E takes it as an input that is off until then.
  - **Who receives it, and the safety gate:** the company's members, from their profiles. Until the real sending domain and team inbox exist, a gate only lets mail through to test addresses on an allowed list. Anyone else is held and logged, and their items stay unsent.
- **Not in E:** Nova's brief in the email (chunk H), the settings screen (chunk F), and no database change (the `emailed_at` column came with D).
- **Test it yourself:** behind the scenes. A three-pretend-day test shows each item once; a pretend morning prints the email to the server log instead of sending it.
- **Arnav's go (4 Dec), asked on its own in the Wave 4 coordinator's session: "Yes, start it now".** The coordinator granted the jobs token. The database token isn't granted, and E needs no migration.
- **Arnav, multiple choice (4 Dec):**
  - when it goes out: **"7:00 am (Recommended)"**, in the company's own time zone;
  - who gets it until chunk F's settings exist: **"Owners and admins (Recommended)"**.
- **Arnav, multiple choice (4 Dec), a question the work turned up.** The saved run has a fourth runway case besides chunk B's three: cash already at or below zero today (`out_of_cash_now`). He chose **"\"Your cash is below zero today.\" (Recommended)"**: a fourth runway line in the email, beside the High item "Out of cash now".
- Cut: worktree `stratiqai-v1-w4s13e`, branch `s13-e-morning-job`, from `main` `4dbb183`. The D branch came in by merge (`6effd6c`) for the page commit `c1dbf95`.
- **Built (4 Dec):**
  - `1bd1325` (S13.3.2): the fourth runway line.
  - `12485f7` (S13.3.1): the list's store reads the unsent items and stamps them `emailed_at` once.
  - `7a7c5d5` and `a88064d`: `@stratiq/jobs` links to `@stratiq/email`. The lockfile gained only that link; the jobs tsconfig gained JSX. Lockfile token and file call from the coordinator; the token went back after the commit.
  - `01d128e` (S13.3.1, S13.3.4): the logic, tested over three pretend mornings. Day 1 sends two items, High first. Day 2 sends only the new one. Day 3 has nothing new, so no email goes out. Also tested: the test-address gate, "not ready yet" before a first run, and the practice run's $736,461 and November 2027.
  - `0eed804` (S13.3.1): `morning-email-hourly` and `morning-email`, registered in the jobs list. They share the checks job's env-scoped `"action-list"` concurrency key (limit 1).
  - Which companies get it: `onboarding` and `active` ones, not deleted. Invited, paused and closed companies don't.
  - The coordinator granted two doc file calls: `.env.example` gains `MORNING_EMAIL_TEST_RECIPIENTS=`, left empty (no inbox address in the public repo), and `docs/runbooks/emails.md` gets its Morning email row.
  - `main` `b3efcc4` (#476, S12 B) was merged in as `dd14f13`. Only CHANGELOG and PROGRESS clashed, and both sides were kept.
  - The local chain was green after the merge:
    - format 0; lint and typecheck 24 of 24; root `pnpm lint` 0 (import walls clean);
    - tests 12 of 12; scripts 0.
- **PR [#477](https://github.com/ARNAV2684/StratiqAI/pull/477)**, head `dd14f13`. CI green: run 47178793998, "pass" in 3m33s. The lint step reported "Import walls: clean", and the database tests "Files=19, Tests=450", "Result: PASS" (E has no migration).

**Chunk E · Test it yourself** (backend only: nothing new on screen, nothing sent because the test-address list is empty, no paid service):
1. Start the app as usual and open the practice tour's Command Center and Cash Forecast. Cash today and the runway month are the same as before.
2. Open the email preview page (`/design/emails`). The morning email still shows as before, with its sender line and $412,380.17.
3. Open `http://localhost:3000/api/inngest`. Its `function_count` is 14, two more than before (12): the morning email's two jobs. Inngest counts the three failure handlers (the engine run and the two syncs) as functions of their own.
4. Sign in and sign out once, as usual.

- **Arnav, multiple choice (4 Dec), on who runs the list: "You run it (Recommended)".** The stream ran it on its own dev server: port 3007, from this worktree. The Anthropic, ElevenLabs and Resend keys were blank, and `MORNING_EMAIL_TEST_RECIPIENTS` wasn't set (E83). Nothing was sent, and no paid call was made. "Before" is chunk D's run above:
  - Step 1 passes: the Command Center says "Your money lasts until November 2027", 13 months, $736,461; Cash Forecast: cash today $736,461, base November 2027, worst July 2027, best "Lasts 24+ months". As before.
  - Step 2 passes: six emails listed; the morning one, "Your morning at Example Robotics: 3 things need you", shows its sender line, $412,380.17 and "Your money lasts until August 2027".
  - Step 3 passes: `function_count` 14. The PR's list first said 11; it now counts the failure handlers as Inngest does.
  - Step 4, in part: signed out, `/command` sends you to the sign-in page (307), and the sign-in page loads. Signing in wasn't run: no test login exists for this, and this chunk changes nothing in sign-in.
  - The server log is clean. The server was stopped; its leftover child on 3007 (in this worktree) was ended, and the port is free (E79).

### Lessons to add

None yet.
