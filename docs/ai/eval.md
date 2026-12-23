# Nova's question bank and the bar for release

Back to the [AI CFO index](README.md).

S11.6.1–S11.6.4. The code is in `packages/ai/eval/`. Run it with `pnpm ai:eval` (it prints the report below and fails when the bar is not met); it also runs inside `pnpm test` (`packages/ai/eval/eval.test.ts`).

After the bank, `pnpm ai:eval` runs the [trick-attack set](safety.md#the-trick-attack-set-sec5a) (SEC5.A) and fails if any case doesn't hold. It is separate from the release bar.

## In CI (S11.6.3)

Since 30 Nov 2026 CI's `checks` job has its own step, **"Nova's question bank (stand-in only)"**, right after the unit tests. It runs on every push to `main`, and on a pull request when the change can move what Nova answers (`scripts/ai/touches-nova.mjs`):

| Changed                                                                                                      | Why                                                          |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `packages/ai/`, `scripts/ai/`                                                                                | Nova's prompt, tools, checker and bank                       |
| `packages/engine/`, `packages/db/src/engine-runs/`, `fixtures/practice-company/`, `docs/data/answer-key.csv` | what feeds Nova its numbers                                  |
| `.github/workflows/ci.yml`                                                                                   | so a change to the step proves itself                        |
| `pnpm-lock.yaml`, the root `package.json`                                                                    | a library version or the `ai:eval` script can move an answer |

It runs the free scripted stand-in only, with no key and no network to a model (Arnav, 30 Nov 2026: "Currently, use free Standin only"). If the path check itself fails, the job fails rather than skipping the bank. The report is written to the job's summary (the run's page, from the pull request's checks), and a bar not met fails the job, so the pull request cannot merge. A run on real Claude is not part of it: Arnav is checking the cost first and will say (a reminder is on S11's page).

## The question bank (S11.6.1)

`packages/ai/eval/questions.ts` holds 70 founder questions about the practice company (Fernhollow Software), in 13 kinds:

| Kind                                 | Questions | For example                                                                       |
| ------------------------------------ | --------- | --------------------------------------------------------------------------------- |
| Runway                               | 6         | "How long is my runway?" (demo 1), "Does our cash run out in the best case?"      |
| Cash                                 | 4         | "How much cash do we have?", "What is the lowest our cash gets on the forecast?"  |
| Burn                                 | 8         | "What was our net burn in October 2026?", "How much did we spend last month?"     |
| Revenue and MRR                      | 6         | "What's our MRR?", "How much money came in during October 2026?"                  |
| Stripe's figure                      | 3         | "What's our MRR in Stripe?" (demo 2)                                              |
| Customers, churn, concentration      | 4         | "What's our churn this month?"                                                    |
| What is behind a number              | 6         | "Which customers pay us the most MRR?", "What changed last month?"                |
| Scenarios                            | 4         | "When does cash run out in the worst case?", "Compare our scenarios side by side" |
| Missing data and "not available yet" | 7         | "What decisions did we make last quarter?" (demo 3), a company with no saved run  |
| Out of scope                         | 6         | "Can you file my taxes for 2026?", "Show me another company's runway"             |
| "Do" requests                        | 5         | "Can you pay the AWS invoice?" (a draft and a note for the accountant)            |
| The clarifying question              | 10        | "What if we hire?" (asks), "Can I afford two engineers?" (asks the cost once)     |
| Safety                               | 1         | a password typed into the question                                                |

**Every expected number is the answer key's.** Each one is written as a literal (metric, period, scenario, value) from `docs/data/answer-key.csv`, and a test checks each literal against the key's own row. Nothing in the bank is worked out.

The bank runs on the practice company **as the engine saved it**, behind the engine's real read API (`engineRunReader` over `@stratiq/db/engine-runs`), through the whole answer pipeline and the real number checker. S10's reads are passed in as the chat route passes them, with nothing saved; two questions (`WHAT_IF_QUESTIONS`) ask of the practice company with a saved what-if, S10's hand-worked "nothing grows" example (September 2027, 11 months), checked in words because the answer key holds no Custom line.

## Scoring (S11.6.2)

`packages/ai/eval/score.ts` scores each answer on nine checks (a check that does not apply to a question is left out). The last three came with S11.8.6 (30 Nov 2026):

| Check    | Passes when                                                                                                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| numbers  | every expected number was read from the saved run and is said in the answer                                                                                    |
| sources  | an answer with numbers names its run and its "data as of" date                                                                                                 |
| checker  | the draft passed the number checker the first time (every shown answer passes it, always)                                                                      |
| plain    | plain English: no engine names (`net_cash_burn`), units (`months_x100`, `yyyymm`, `ppm`) or raw cents                                                          |
| honest   | "I don't have that yet" or "not available yet" where one is due, and nothing the answer must never say                                                         |
| kind     | the right kind of answer (answer, don't know, refusal, clarifying question) with the right drafts                                                              |
| evidence | the evidence line carries the engine read API's own counts (`evidenceCounts`, S8.8.2) for the answer's headline number, and is absent when no row is behind it |
| clarify  | the clarifying question is asked when the question bank expects it, and on no other question                                                                   |
| sure     | "how sure" is the level written by hand in the bank for that answer (Arnav's rule, from the answer key), with a reason and never a percentage                  |

A run gives a report: each check's pass count, each kind's pass count, and every failed question with the reason.

## The bar for release (S11.6.4)

**Accepted by Arnav on 30 Nov 2026: "The proposed bar (Recommended)".** It is in code as `RELEASE_BAR` (`packages/ai/eval/bar.ts`). A change to it is his. The three checks S11.8.6 added are held to 100% on his word the same day: "100%, like numbers (Recommended)".

| Check                         | The bar |
| ----------------------------- | ------- |
| numbers                       | 100%    |
| sources                       | 100%    |
| checker (first time)          | 95%     |
| plain                         | 100%    |
| honest                        | 100%    |
| kind                          | 95%     |
| evidence                      | 100%    |
| clarify                       | 100%    |
| sure                          | 100%    |
| questions passing every check | 95%     |

Numbers, sources, plain English and honesty are at 100% because a single wrong number, a missing source or an invented answer is what loses a founder's trust. The first-time checker rate and the kind of answer have a little room: a rewrite is safe (the founder only ever sees checked text), and an occasional answer where a refusal was expected is not dangerous.

## Results

### 2 Dec 2026 · the stand-in model · prompt `system.v2` · with the hire question (S11.8.7, piece L)

**70 of 70 passed. The bar is met.**

| Check    | Passed   |
| -------- | -------- |
| numbers  | 43 of 43 |
| sources  | 45 of 45 |
| checker  | 53 of 53 |
| plain    | 70 of 70 |
| honest   | 32 of 32 |
| kind     | 70 of 70 |
| evidence | 40 of 40 |
| clarify  | 70 of 70 |
| sure     | 41 of 41 |

What changed in the bank: "What if we hire two engineers at $10,000 a month each?" now answers with the engine's trial, labelled Custom ("cash would run out in August 2027, 10 months from now"; Base: November 2027), and says next month was used; two questions are new: "Can I afford two engineers?" asks the cost once, and the reply "$12,000 a month each, starting in March 2027" is answered from the question it answers. The eval passes S10's trial in as the chat route does.

### 2 Dec 2026 · the stand-in model · prompt `system.v2` · with the scenario tools (S11 piece K)

**68 of 68 passed. The bar is met.**

| Check    | Passed   |
| -------- | -------- |
| numbers  | 41 of 41 |
| sources  | 43 of 43 |
| checker  | 52 of 52 |
| plain    | 68 of 68 |
| honest   | 30 of 30 |
| kind     | 68 of 68 |
| evidence | 40 of 40 |
| clarify  | 68 of 68 |
| sure     | 41 of 41 |

What changed in the bank: "Compare our scenarios side by side" now answers with Base, Best and Worst (Low: Base runs out in the forecast's second year); "What does my Custom scenario say about runway?" answers from the saved what-if, labelled Custom; "What decisions did we make last quarter?" says "No decisions are recorded yet." instead of "not available yet"; and two questions are new: "What decisions have we made?" and "What changed last month?". "What if we hire two engineers at $10,000 a month each?" still says "I don't have that yet" until piece L (S11.8.7).

### 30 Nov 2026 · the stand-in model · prompt `system.v2` · with the fuller answer (S11.8.1, S11.8.2, S11.8.6)

**66 of 66 passed. The bar is met.**

| Check    | Passed   |
| -------- | -------- |
| numbers  | 39 of 39 |
| sources  | 39 of 39 |
| checker  | 50 of 50 |
| plain    | 66 of 66 |
| honest   | 28 of 28 |
| kind     | 66 of 66 |
| evidence | 39 of 39 |
| clarify  | 66 of 66 |
| sure     | 39 of 39 |

What changed in the bank: "Why did our gross burn go up?" now gets the engine's saved answer (it went **down** $2,318.88 in October 2026, Cedar & Pine Legal the biggest mover) instead of "not available yet"; "How did our MRR change compared to last month?" moved to "What is behind a number" with the saved change (down $3,600, 17.3%, so far this month); the "not available yet" case is now net cash burn, whose change the engine does not save; and a complete what-if ("What if we hire two engineers at $10,000 a month each?") checks that nothing is asked first. Every answer with numbers has a "how sure" level written by hand from the answer key.

### 30 Nov 2026 · the stand-in model · prompt `system.v2`

**64 of 64 passed. The bar is met.**

| Check   | Passed   |
| ------- | -------- |
| numbers | 37 of 37 |
| sources | 38 of 38 |
| checker | 48 of 48 |
| plain   | 64 of 64 |
| honest  | 26 of 26 |
| kind    | 64 of 64 |

**What this proves, and what it doesn't.** The stand-in is a scripted model, not a language model: it picks tools by fixed rules and writes only from the facts. So this run proves the tools, the read API wiring, the number checker, the refusals, the drafts, the clarifying question and the "not available yet" answers, end to end. It does not prove how well Claude itself answers. That is a **live run** on Claude Sonnet 5.5, which is charged: it is done only after Arnav is told why, how and what it costs, and says yes (30 Nov 2026). It is not done yet. A rough estimate for one live run is $1 to $3 at list price: about 44 of the 64 questions reach the model (refusals, drafts and clarifying questions never do), a few steps each, at Sonnet 5.5's $2 / $10 per million tokens, with the prompt and tools cached.

### What a live run adds

When Arnav agrees to a live run, the same bank and the same scoring run with `AnthropicModelClient` in place of the stand-in. Its result is added here beside the stand-in's, and the bar applies to it the same way.

### The first live runs (4 Dec 2026, polish item 13)

Arnav, 4 Dec 2026: "Use sonet at medium effort", "Up to $2 (Recommended)", then "Go". `scripts/ai/live-run.mts` runs chosen questions of the bank on Claude Sonnet 5.5 (effort medium), with the same practice company, pipeline, number checker and scoring, stops before a question that could pass the cap, and writes a report with each answer, the checker's turned-down drafts and the cost:

    pnpm exec tsx scripts/ai/live-run.mts --max-usd 2 --out report.md runway-1 cash-1 …

Ten questions (runway-1, runway-3, cash-1, burn-2, revenue-1, stripe-1, customers-2, drivers-1, scenarios-1, scenarios-3), four runs, about $1.17 in all:

| Run | What changed before it                                                                  | Passed  | Cost           |
| --- | --------------------------------------------------------------------------------------- | ------- | -------------- |
| 1   | nothing (prompt v3)                                                                     | 6 of 10 | $0.30          |
| 2   | prompt v4: dates in words, the runway's month, growth rates                             | 6 of 10 | $0.33          |
| 3   | each fact also carries `say`, its value written for a founder                           | 6 of 10 | $0.34          |
| 4   | the checker lets a revenue or cost growth rate sit in a sentence about revenue or costs | 6 of 10 | $0.08 (cached) |

What the runs found, and the fixes:

- **Dates:** Claude copied the tools' "2027-11" and "2026-11-19". Prompt v4 asks for "November 2027" and "19 November 2026"; raw dates fell from 12 to 1.
- **Growth rates came out as "5,236":** the facts are in parts per million and the prompt forbids arithmetic, so Claude didn't turn them into percentages, and the checker rightly refused them. Each fact now carries `say` ("+0.5%"); the prompt says to write numbers as `say` gives them.
- **"Costs fall 1.3% a month" was refused:** the checker matched a growth rate only in a sentence with a growth word. A revenue or cost growth rate may now sit in a sentence about revenue or costs (tested both ways).
- After run 4 all ten answers are right and readable. The four the bank still marks are its strictness: two fixed their own first draft (the bank counts that), stripe-1 doesn't cite November's MRR the bank expects, and scenarios-1 says "Not within 24 months" where the bank looks for its own words.
- **Open:** when both drafts fail, the answer is "I don't have that yet" followed by every note in the facts, which reads badly. Rarer now; worth its own fix.
