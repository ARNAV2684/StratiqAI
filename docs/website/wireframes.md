# Wireframes (W1.3.1 and W1.3.2)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes.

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
  1. A metric card: "When your cash runs out" · "Jan 2028" · "Projected runway: 14 months at today's pace" (plain English first; the shared app card, ST6).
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
- Body: "Three plans. Every plan includes both connections, the dashboard, the AI CFO, Action required and the morning email."
- Action: "See pricing" (quiet button to `/pricing`)

### 7. Closing band

As on every page.

### What is deliberately not on Home

No statistics section, no logo walls, no founder credentials, no waitlist count, no countdowns or spot counters, no chat bot, no demo links. Each is explained in the [claims audit](claims-audit.md).

---

## How it works (`/how-it-works`) · W1.3.2

### 1. Page top

- **Heading (h1):** "How StratiqAI works"
- Body: "Four steps, from connecting your books to an email each morning that tells you what needs you."

### 2. The four steps

Each step is its own block: a number, a heading, two short paragraphs and a "Good to know" line.

1. **Connect QuickBooks and Stripe**
   - "After our team sets up your company, you get an invite link and choose your own password. Then you connect QuickBooks and Stripe, one click each, by signing in to them and approving read-only access."
   - "The first load reads up to 24 months of history. A screen tells you we are reading your books while it runs."
   - Good to know: "Read-only means StratiqAI cannot create, change or delete anything in QuickBooks or Stripe, and it cannot move money."
2. **See your numbers**
   - "StratiqAI works out your cash, burn, revenue and runway by fixed rules, the same way every time. The headline is projected runway: the month your cash is expected to run out."
   - "A 24-month forecast shows Base, Best and Worst scenarios. Any number opens to the rows it was built from."
   - Good to know: "Your numbers refresh every night, and whenever you press Refresh now. Version 1 works in US dollars."
3. **Ask your AI CFO**
   - "Ask in plain English: why did burn go up, how long is our runway if revenue stays flat, what changed since last month."
   - "The AI CFO answers from your saved numbers. It does not do its own maths. When you make a decision, it keeps what you decided and why, and uses that the next time you ask."
   - Good to know: "If the numbers cannot answer a question, it says so."
4. **Get the morning email**
   - "After each nightly sync, fixed rules check your numbers and fill an Action required list. Each item is tagged High, Medium or Low."
   - "Each morning you get one email with the new High and Medium items. It never repeats an item. Dismiss one with a reason and the reason is remembered."
   - Good to know: "The rules are fixed and written down. The list is not an AI guess."

### 3. What you need

- Heading: "What you need to start"
- A short list: "A QuickBooks Online company." · "A Stripe account." · "Permission to connect both (usually an admin)." · "Books in US dollars."

### 4. Closing band

---

## Product (`/product`) · W1.3.2

### 1. Page top

- **Heading (h1):** "What StratiqAI does in version 1"
- Body: "One place for your cash, burn, revenue and runway, an AI CFO that knows them, and a short list of what needs you."
- Notice (bordered box): "StratiqAI is in early access. This page describes version 1 and nothing beyond it."

### 2. The rooms

- Heading: "What is inside"
- Shows: a list of the app's rooms, using the app's own names, each with one line. Two columns on a desktop.
  - **Cash & runway** · "Projected runway first, with current runway beside it, and a 24-month forecast."
  - **Revenue** · "MRR from your Stripe subscriptions, and where it changed."
  - **Spending** · "Where the money goes, with the four burn figures: Gross Burn, Cash Burn, Operating Net Burn and Net Cash Burn."
  - **Scenarios** · "Base, Best and Worst, side by side on one chart."
  - **Ask** · "Your AI CFO. Answers from your saved numbers and remembers your decisions."
  - **Action required** · "What needs you, tagged High, Medium or Low."
  - **Connections** · "QuickBooks and Stripe: when each last synced, and a Refresh now button."

### 3. Three things that make it different

- Heading: "Three things we hold ourselves to"
- Shows: three blocks, each with a small example panel (marked "Example").
  1. **Numbers come from one place** · "Every number on screen, in the email and in a chat answer comes from the same saved calculation. Open it to see the rows."
  2. **The AI CFO remembers the why** · "When you decide to hold a hire or accept a higher burn, the reason is kept with the numbers. Months later you can ask why."
  3. **Plain English first** · "The everyday words first, the finance term second, the maths when you ask for it."

### 4. What is not in version 1

- Heading: "Not in version 1"
- Body: "We would rather tell you now."
- A plain list: "Bank feeds." · "Spreadsheet imports and file uploads." · "Currencies other than US dollars." · "Voice and a mobile app." · "Hires and one-off purchases inside scenarios." · "Views across several companies for accountants."
- Line below: "If one of these decides it for you, tell us on the early-access form. It helps us choose what comes next."

### 5. Closing band

---

## Security (`/security`) · W1.3.2

### 1. Page top

- **Heading (h1):** "How we look after your data"
- Body: "Connecting your books is a big ask. Here is exactly what StratiqAI can and cannot do, in plain words."
- Notice: "We are building to SOC 2 controls. We are not certified yet, and we will not say we are until an independent auditor has confirmed it."

### 2. What StratiqAI can and cannot do

- Heading: "Read-only, by design"
- Two short lists side by side:
  - **It can:** "Read your QuickBooks transactions, accounts and reports." · "Read your Stripe customers, subscriptions, invoices and payments."
  - **It cannot:** "Create, change or delete anything in QuickBooks or Stripe." · "Move money or issue refunds." · "See your QuickBooks or Stripe password. You sign in on their pages, not ours."
- Line: "You can disconnect either source at any time from the Connections room."

### 3. How your data is protected

- Heading: "How your data is protected"
- Shows: six short points in a grid, each a title and two lines.
  - **Kept apart** · "Each company's data is separated from every other company's in the database itself, and that separation is tested."
  - **Encrypted** · "Data is encrypted in transit and at rest. The tokens that let us read QuickBooks and Stripe are encrypted again on top."
  - **Logged** · "Every change is written to an audit log that the app cannot edit or delete."
  - **Least access** · "Our staff see only what their job needs. Support access to a company needs a reason, is time-limited and is logged."
  - **No secrets in code** · "Keys are kept out of our code and logs, and every change is scanned for them."
  - **Yours to take or delete** · "You can ask for an export of your numbers, memories and decisions, or for your company's data to be deleted."

### 4. How the AI CFO uses your data

- Heading: "How the AI CFO uses your numbers"
- Body: "The AI CFO reads the numbers StratiqAI has already worked out and saved. It does not calculate its own, and its answers are checked against those saved numbers before you see them. To write an answer, the relevant figures are sent to our AI provider. The provider is named in our list of subprocessors."

### 5. Who else handles your data

- Heading: "Who else handles your data"
- Body: "We use a small number of vendors for hosting, the database, email and the AI model. The full list of subprocessors will be published with our privacy policy before launch. Ask us for the current list at any time."
- Action: text link to the privacy policy (DRAFT), and the contact email.

### 6. Report a problem

- Heading: "Found a security problem?"
- Body: "Email us at [the contact address]. We read every report."

### 7. Closing band

---

## Pricing (`/pricing`) · W1.3.2

### 1. Page top

- **Heading (h1):** "Pricing"
- Body: "Three plans while StratiqAI is in early access. Every plan includes the whole of version 1."

### 2. The plans

Shows: three plan cards in a row (stacked on a phone). No spot counters, no deadlines, no crossed-out prices.

| Plan           | Price        | Who it is for                                                                                                                 | Button                                                            |
| -------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Design Partner | $260 / month | "For the first companies who want to shape the product with us. You work directly with our team and tell us what is missing." | "Apply as a Design Partner" → `/early-access?plan=design-partner` |
| Early Bird     | $280 / month | "For companies joining during early access."                                                                                  | "Apply for Early Bird" → `/early-access?plan=early-bird`          |
| Standard       | $400 / month | "The regular plan."                                                                                                           | "Get early access" → `/early-access?plan=standard`                |

Prices are hidden until DEC-16 is agreed with the owner (Arnav, ST6); the table keeps them for when `showPrices` is turned on. Line below the cards: "While we are in early access, we agree your plan and price with you before anything is charged."

### 3. Every plan includes

- Heading: "Every plan includes"
- A plain list: "QuickBooks and Stripe connections, read-only." · "Cash & runway, Revenue, Spending and Scenarios." · "The AI CFO, with memory of your decisions." · "Action required and the morning email." · "Nightly sync and Refresh now."

### 4. Questions

- Heading: "Questions"
- Shows: four question-and-answer pairs as plain headings and paragraphs (no accordions).
  - "Do I need a card to apply?" · "No. The early-access form asks for no payment details."
  - "How do I get started?" · "Send the form. A person from our team replies, and if StratiqAI is a fit you get an invite link."
  - "Which tools does it connect to?" · "QuickBooks Online and Stripe. Nothing else in version 1."
  - "What is a Design Partner?" · "One of the first companies to use StratiqAI, who agrees to tell us plainly what works and what does not."

### 5. Closing band

---

## About (`/about`) · W1.3.2

### 1. Page top

- **Heading (h1):** "About StratiqAI"
- Body: "StratiqAI is built for companies with CFO-level complexity and no full-time finance leader."

### 2. Why we are building it

- Heading: "Why we are building it"
- Body, three short paragraphs:
  - "Most young companies reach a point where the money questions get hard before there is anyone whose job it is to answer them. The founder becomes the finance team, usually at night."
  - "The tools they already have record what happened. None of them remembers why. StratiqAI is our answer: continuous AI finance that remembers the why behind every decision."
  - "We start small on purpose: two connections, a handful of numbers we can prove, and an AI CFO that only says what the numbers support."

### 3. How we work

- Heading: "What we hold ourselves to"
- A short list of three, each a title and one line: **Plain English first.** · **Every number traces to its source.** · **Honest about what is not built.**

### 4. The company

- Heading: "The company"
- Body: "StratiqAI is a product of NeuraCraft LLC, based in Chicago, Illinois."
- Links: the LinkedIn page, the contact email.
- A place is left here for a short founder note. It is not built until the owner supplies the words ([question 4](README.md#questions-for-the-owner)).

### 5. Closing band

---

## Blog (`/blog`) · W1.3.2

### 1. Page top

- **Heading (h1):** "Blog"
- Body: "Practical thinking on runway, cash, hiring and fundraising, for founders who are also the finance team."

### 2. The posts

- Shows: a list of posts, newest first. Each row: category (small label), title (links to the post), summary, date and reading time. No images, no filters (seven posts do not need them).

### 3. Closing band

## Blog post (`/blog/[slug]`) · W1.3.2

- "← All posts" link.
- Category (small label).
- **Heading (h1):** the post title.
- Date · reading time · "StratiqAI".
- The post body, in a narrow reading column: `h2` headings, paragraphs, lists, quotes.
- Closing band.

---

## Get early access (`/early-access`) · W1.3.2

Two columns on a desktop (words on the left, form on the right); one column on a phone with the form straight after the heading.

### 1. Page top

- **Heading (h1):** "Get early access"
- Body: "Tell us a little about your company. A person from our team will reply by email."
- A short list under it: "No card needed to apply." · "We only use your details to reply to you." · "Prefer email? Write to [the contact address]."

### 2. The form

Fields follow the [lead form contract](../api/leads.md) exactly.

| Field      | Label                                                                                                                               | Kind                                                                                 | Required | Contract field  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------- | --------------- |
| Name       | "Your name"                                                                                                                         | Text                                                                                 | Yes      | `name`          |
| Work email | "Work email"                                                                                                                        | Email                                                                                | Yes      | `work_email`    |
| Company    | "Company"                                                                                                                           | Text                                                                                 | Yes      | `company`       |
| Stage      | "Stage"                                                                                                                             | Choice: Pre-seed, Seed, Series A, Series B or later, Other                           | Yes      | `stage`         |
| Plan       | "Plan you are interested in"                                                                                                        | Choice: Not sure yet, Design Partner, Early Bird, Standard. Pre-chosen from `?plan=` | No       | `plan_interest` |
| Heard from | "How did you hear about us?"                                                                                                        | Text                                                                                 | No       | `heard_from`    |
| Challenge  | "What is your biggest finance challenge right now?"                                                                                 | Long text, with a character count                                                    | No       | `challenge`     |
| LOI        | "I'm open to signing a non-binding letter of intent" with the hint "Not a contract. It tells us you are serious and helps us plan." | Checkbox                                                                             | No       | `loi_interest`  |

- Hidden from people: a `website` field (the honeypot) and the time the form was first shown (`started_at`).
- Button: "Send". While sending: "Sending…", and the button cannot be pressed twice.
- Under the button: "By sending this you agree to our privacy policy." (link)

### 3. States

- **Field errors:** shown under the field in words, tied to the field, and the first field with an error is focused. Example: "Enter your work email, like name@company.com."
- **Sent:** the form is replaced by "Thanks. We have your details." and "A person from our team will reply by email." The message is focused and announced.
- **Could not be sent:** a box above the button: "We couldn't send this. Your answers are still here. Try again in a moment, or email us at [the contact address]." Nothing typed is lost.
- **Too many tries:** "That is a lot of tries in a short time. Wait a minute, then try again."

No closing band on this page: the form is the call to action.

---

## Legal pages (`/legal/privacy`, `/legal/terms`, `/legal/cookies`) · W1.3.2

The same layout for all three.

- **Heading (h1):** "Privacy policy" / "Terms of service" / "Cookie policy"
- Notice, directly under the heading: "DRAFT. This page is a placeholder. The final text is being prepared by NeuraCraft LLC and is not yet in force."
- Body: two or three honest sentences saying what the page will cover and what is true today. No invented legal terms.
  - Privacy: what the website collects today (only what you type into the early-access form) and what it is used for (replying to you).
  - Terms: that StratiqAI is in early access and that terms will be agreed with each company before it starts.
  - Cookies: that the website sets no cookies while analytics is off, and what would change if it were turned on.
- Contact line with the email address.
- No closing band.

---

## Not found · W1.3.2

- **Heading (h1):** "We can't find that page"
- Body: "It may have moved when we rebuilt the site."
- Actions: "Go to the home page" (main button) · "Get early access" (quiet button)
