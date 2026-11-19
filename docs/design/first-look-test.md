# First-look test (S2.6.2)

Back to the [design index](README.md)

> **Status: Blocked.** Needs 2–3 real founders (the owner plus a design partner); Arnav arranges. The script below is ready to run. No findings exist yet; the results table is a template.

## What this test checks

The "feels like home" rule ([ADR-0010](../decisions/ADR-0010-feels-like-home.md)) says a founder who has lived in Stripe and QuickBooks should recognise the app at first sight. The test is the plan's measure for it: **each founder finds cash, runway and MRR unaided in under 10 seconds each.** It also checks that they can find their biggest cost, ask the AI CFO one question and hide the numbers.

This round runs on the prototype with mock numbers. The same test is repeated on real numbers in S9.5.6.

## Setup

| Item        | Detail                                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Who         | 2–3 founders: the owner plus at least one design partner. People who have not seen the prototype                                          |
| Where       | The prototype at `/prototype/home` (run locally with `NEXT_PUBLIC_PROTOTYPE` not set to `0`), shared over a call or in person             |
| Devices     | A laptop for every founder; at least one founder also on a phone                                                                          |
| Recording   | Ask for consent to record the screen and voice. If they say no, take written notes with a stopwatch                                       |
| Time        | 15 minutes each                                                                                                                           |
| Facilitator | One person asks, one person times and notes. Never the same person                                                                        |
| Rule        | No hints, no pointing, no "warmer, colder". If they are stuck for 30 seconds, say "that's fine, let's move on" and record it as not found |

Before starting, say: "This is a practice company called Northwind Labs with made-up numbers. We are testing the screen, not you. Please think out loud. I won't be able to help, and that is deliberate."

Start every task from Home, with the page scrolled to the top. Start the timer when you finish reading the task aloud; stop it when they point at or say the right number.

## Tasks

| #   | Read this aloud                                                                          | Pass                                                                                                                       | Right answer (mock data)                 |
| --- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1   | "How much cash does this company have?"                                                  | Found unaided in under 10 seconds                                                                                          | $412,600                                 |
| 2   | "When does this company run out of money?"                                               | Found unaided in under 10 seconds; they point at the projected runway, not the current runway                              | November 2027 (13 months)                |
| 3   | "What is this company's MRR?"                                                            | Found unaided in under 10 seconds                                                                                          | $17,200                                  |
| 4   | "What is this company's biggest cost?"                                                   | Found unaided in under 30 seconds                                                                                          | Payroll, $31,400 in October              |
| 5   | "Ask the AI CFO one question you would really ask about your own company."               | They find where to ask, send a question and notice where the answer's numbers come from, in under 30 seconds to first send | Any question; note the wording           |
| 6   | "You are about to share your screen with someone outside the company. Hide the numbers." | Found unaided in under 15 seconds                                                                                          | The "Hide numbers" toggle in the top bar |

After task 2, ask one follow-up without timing: "There are two runway figures here. What do you think the difference is?" Write down their words.

After task 3, ask: "Where would you click to see which customers make up that number?" (checks the drill-down).

## Think-aloud prompts

Use only these, and only when they go quiet:

- "What are you looking at now?"
- "What did you expect to see there?"
- "What does that word mean to you?"
- "What would you click next, and why?"
- "Does this remind you of anything you already use?"

## Closing questions (5 minutes)

1. "What did this remind you of?" (do not suggest Stripe or QuickBooks)
2. "Which word or number on the first screen was unclear?"
3. "What is missing that you check every week today?"
4. "Would you open this tomorrow morning? What for?"
5. "Anything that felt like too much?"

## Results (template)

| Founder            | Task             | Time | Found unaided? | What they said |
| ------------------ | ---------------- | ---- | -------------- | -------------- |
| Founder A (laptop) | 1 Cash           |      |                |                |
| Founder A (laptop) | 2 Runway         |      |                |                |
| Founder A (laptop) | 3 MRR            |      |                |                |
| Founder A (laptop) | 4 Biggest cost   |      |                |                |
| Founder A (laptop) | 5 Ask a question |      |                |                |
| Founder A (laptop) | 6 Hide numbers   |      |                |                |
| Founder B (phone)  | 1 Cash           |      |                |                |
| Founder B (phone)  | …                |      |                |                |

Record founders as "Founder A", "Founder B": no names or company details in this file.

### Summary (fill in after the sessions)

| Measure                                            | Target                          | Result |
| -------------------------------------------------- | ------------------------------- | ------ |
| Cash found unaided in under 10 seconds             | Every founder                   |        |
| Projected runway found unaided in under 10 seconds | Every founder                   |        |
| MRR found unaided in under 10 seconds              | Every founder                   |        |
| Biggest cost found                                 | Every founder, under 30 seconds |        |
| Asked the AI CFO a question                        | Every founder                   |        |
| Hid the numbers                                    | Every founder, under 15 seconds |        |

## What happens with the findings (S2.6.3)

1. List every miss and every confusing word under "Findings" below, most serious first.
2. Fix each one in the design system, the prototype and the matching screen spec in [`screens/`](screens/). A task missed by two founders is fixed before anything else.
3. If a fix changes a first-screen element, re-run tasks 1–3 with one founder.
4. Change each screen spec's status line from "Provisional: frozen for V1 build pending Arnav's vision and the first-look test" to "Frozen for V1" and note the date.
5. Repeat the whole test on real numbers in S9.5.6.

## Findings

_None yet: the test has not been run._
