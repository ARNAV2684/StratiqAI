# Wireframes (W1.3.1 and W1.3.2)

**Status: draft, awaiting Arnav's approval**

Back to the [website index](README.md).

Text wireframes: each page, section by section, top to bottom, with the words that go in it. The words follow the [message](message.md) and the [tone guide](tone.md); the look follows the [visual direction](visual-direction.md). Sprint W2 builds exactly this.

How to read a section:

- **Heading** is the text of the section's heading (`h1` for the first, `h2` after).
- **Body** is the copy, close to final.
- **Shows** is anything that is not plain text.
- **Action** is a button or link.

## On every page

**Header.** Wordmark "StratiqAI" (links to Home) · How it works · Product · Security · Pricing · Blog · button "Get early access". On a phone: wordmark, the button, and a "Menu" control that opens the links.

**Closing band** (last section of every page except Get early access, the legal pages and Not found).

- Heading: "See your own numbers in StratiqAI"
- Body: "StratiqAI is in early access. Tell us about your company and a person from our team will reply."
- Action: "Get early access" (main button)

**Footer.** Three link columns (Product, Company, Legal) as in the [site map](site-map.md). Then: "© 2026 NeuraCraft LLC, Chicago, Illinois. StratiqAI is a product of NeuraCraft LLC." and "QuickBooks and Stripe are trademarks of their owners. StratiqAI is not affiliated with or endorsed by either."

---

## Home (`/`) · W1.3.1

The order is the one the plan asks for: hero, the problem, how it works, product glimpses, trust, pricing teaser, call to action.

### 1. Hero

- Eyebrow (small label): "For founders who are also the finance team"
- **Heading (h1):** "An AI CFO that knows your numbers and remembers your decisions."
- Body: "StratiqAI reads your QuickBooks and Stripe, works out your cash, burn and runway, and tells you each morning what needs your attention."
- Actions: "Get early access" (main button) · "See how it works" (quiet button, to `/how-it-works`)
- Small line under the buttons: "Read-only connections. No card needed to apply."
- Shows (to the right on a desktop, below on a phone): one example panel, marked "Example", with three parts stacked:
  1. A metric card: "Projected runway" · "14 months" · "Cash runs out in Jan 2028 at today's pace".
  2. A short Action required list: one High row ("Net Cash Burn is up 22% on last month"), one Medium row ("Two look-alike payments to the same vendor").
  3. One line of conversation: "Why did burn go up?" and the reply "Payroll rose $18,400 after the two hires you approved in March."

### 2. The problem

- Heading: "The numbers are in your tools. The reasons are in your head."
- Body, two short paragraphs:
  - "QuickBooks knows what you spent. Stripe knows what you earned. Neither knows why you hired early, held a price, or pushed a launch."
  - "When you are the founder and the finance team, that reasoning lives in your memory and in old messages. Six months later, nobody can say why the plan changed. StratiqAI keeps the numbers and the reasons together."
- Shows: nothing. Plain text, kept narrow.

### 3. How it works

- Heading: "How it works"
- Shows: four numbered steps in a row (stacked on a phone). Each has a short title and two lines.
  1. **Connect** · "Connect QuickBooks and Stripe in one click each. Read-only: StratiqAI never changes your books or moves money."
  2. **See your numbers** · "Cash, burn, revenue and runway, worked out the same way every time. Open any number to see the rows behind it."
  3. **Ask your AI CFO** · "Ask a question in plain English. It answers from your saved numbers and remembers what you decided and why."
  4. **Get the morning email** · "After each nightly sync, an Action required list is updated. One email tells you what is new."
- Action: "How it works, step by step" (text link to `/how-it-works`)

### 4. Product glimpses

- Heading: "What you get in version 1"
- Shows: three cards side by side (stacked on a phone), each with a small example panel on top, a title and two lines. Every panel is marked "Example".
  1. **Runway first** · panel: Projected runway and Current runway side by side · "The month your cash is projected to run out, with a 24-month forecast and Base, Best and Worst scenarios."
  2. **An AI CFO that remembers** · panel: a question, an answer quoting two numbers, and a "Remembered" line · "Answers come from your saved numbers, never from guesswork. Decisions and their reasons are kept."
  3. **Action required** · panel: three rows tagged High, Medium, Low · "A short list of what needs you, filled by fixed rules after every sync. Dismiss an item with a reason and that is remembered too."
- Action: "See the product" (text link to `/product`)

### 5. Trust

- Heading: "Built to be trusted with your books"
- Shows: four short points in a two-by-two grid.
  - **Read-only** · "StratiqAI reads from QuickBooks and Stripe. It cannot create, change or delete anything in them."
  - **Every number traces back** · "Each figure comes from a saved calculation and opens to the rows it was built from."
  - **The AI does not do the maths** · "The AI CFO reads the same saved numbers you see. It does not calculate its own."
  - **Your data is yours alone** · "Each company's data is kept apart from every other company's, and every change is written to an audit log."
- A plain line below: "We are building to SOC 2 controls. We are not certified yet."
- Action: "How we look after your data" (text link to `/security`)

### 6. Pricing teaser

- Heading: "Simple pricing while we are in early access"
- Body: "Three plans, from $260 a month. Every plan includes both connections, the dashboard, the AI CFO, Action required and the morning email."
- Action: "See pricing" (quiet button to `/pricing`)

### 7. Closing band

As on every page.

### What is deliberately not on Home

No statistics section, no logo walls, no founder credentials, no waitlist count, no countdowns or spot counters, no chat bot, no demo links. Each is explained in the [claims audit](claims-audit.md).
