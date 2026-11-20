# Message hierarchy (W1.1.1)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes. "AI CFO" is a placeholder name until Arnav decides it ([ADR-0029](../decisions/ADR-0029-ai-cfo-name-and-voice.md)); it lives in one place in code.

Back to the [website index](README.md).

What the website says, in what order, and to whom. Every page draws its words from here. The rule that sits above all of it: **the site only claims what V1 does** (see the [claims audit](claims-audit.md)).

## The two lines we were given

These come from the owner (questionnaire answer Q21) and are not rewritten:

- **Customer line:** companies with CFO-level complexity and no full-time finance leader.
- **Pitch line:** continuous AI finance that remembers the why behind every decision.

## One sentence, one paragraph

**One sentence (the home page headline):**

> An AI CFO that knows your numbers and remembers your decisions.

**One paragraph (the home page introduction):**

> StratiqAI reads your QuickBooks and Stripe, works out your cash, burn and runway, and tells you each morning what needs your attention. Ask it a question and it answers from your real numbers. Make a decision and it remembers what you decided and why.

## The hierarchy

| Level                   | Message                                                                                                                                      | Where it appears                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1. Who it is for        | Companies with CFO-level complexity and no full-time finance leader. In plain words: you are the founder, and you are also the finance team. | Home hero (eyebrow), About, page descriptions |
| 2. What it is           | An AI CFO that knows your numbers and remembers your decisions.                                                                              | Home headline, social image, site description |
| 3. Why it is different  | Continuous AI finance that remembers the why behind every decision. Dashboards show what happened; StratiqAI also keeps why.                 | Home "the problem" section, Product, About    |
| 4. How it works         | Connect, numbers, AI CFO, watch (the four proof points below).                                                                               | Home, How it works, Product                   |
| 5. Why you can trust it | Read-only connections. Every number traces to its source. The AI never calculates. Your data is separated from every other company's.        | Home trust section, Security                  |
| 6. What to do next      | Get early access. A person from our team replies.                                                                                            | Every page                                    |

## The four proof points

Each one is a thing V1 does. Each page that describes the product uses these four, in this order, with these words.

| #   | Short name                   | Plain-English claim                                                                                                        | The detail behind it                                                                                                                                                                            |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Connect**                  | Connect QuickBooks and Stripe in one click each. Read-only.                                                                | V1 has exactly two sources. StratiqAI reads; it never changes your books or moves money. The first load brings in 24 months, then it syncs every night, with a "Refresh now" button.            |
| 2   | **Numbers you can trace**    | See cash, burn, revenue and runway, and open any number to see the rows behind it.                                         | Runway leads: the month your cash is projected to run out, with today's runway beside it. A 24-month forecast with Base, Best and Worst scenarios. Every number comes from a saved calculation. |
| 3   | **An AI CFO that remembers** | Ask a question in plain English. It answers from your saved numbers and remembers your decisions and the reasons for them. | The AI CFO does not do its own maths. It reads the same saved numbers the dashboard shows. Decisions and their reasons are kept, so the next answer takes them into account.                    |
| 4   | **It watches for you**       | An Action required list, and one email each morning with what is new.                                                      | Fixed rules, not guesses, fill the list after every nightly sync. Items are tagged High, Medium or Low. The morning email carries only new High and Medium items and never repeats one.         |

## Supporting messages

- **Plain English first.** The technical term comes second, the maths on request. The site is written the same way the product talks.
- **Feels like home.** Founders already know Stripe and QuickBooks. StratiqAI uses the same metric names and the same way of drilling from a number to its rows. We say this in words; we never use their logos as decoration or imply a partnership.
- **Honest about the stage.** StratiqAI is in early access. The site says so on the pages where it matters (Home, Product, Pricing, Security) and lists what is not in V1.
- **A person replies.** Early access is a conversation with our team, not an automated sign-up.

## What we never say

These are out of V1 or unproven, so they do not appear as claims anywhere on the site:

- Bank feeds or Plaid, Google Sheets, Excel, Xero, payroll tools, or "20+ integrations".
- Risk Radar, a 3-statement modeller, a "Cash Flow Agent", fundraising or working-capital agents.
- A phone line or a mobile app. (Nova's voice inside the app is in V1 since 21 Nov 2026, S2.8.7; Arnav: "Yes, remove it" on the website's "no voice" line.)
- Multi-currency. V1 is US dollars only.
- "SOC 2 certified", or any SOC 2 date. The line is: "We are building to SOC 2 controls. We are not certified yet."
- Counts and dates we cannot back: "50+ founders", "2 of 5 spots", a launch month.
- Statistics without a named source.
- "Real-time". V1 syncs nightly and on request.
- That StratiqAI replaces an accountant, a bookkeeper or a human CFO's judgement.

## Words we use and avoid

See the [tone guide](tone.md).

## Open points for the owner

Listed in the [website index](README.md#questions-for-the-owner).
