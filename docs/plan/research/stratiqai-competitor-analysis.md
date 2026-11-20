> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/research/stratiqai-competitor-analysis.md`. Change the source first, then run `pnpm docs:mirror-plan`.

> **Screenshots are not in the repo.** Only the written pages of the competitor study are copied; the images they link to stay in Arnav's `master-plan/research/` (internal reference only).

# StratiqAI and the AI CFO market: the best of everyone

20 Nov 2026 · written for Arnav · **nothing is built.** Later the same day Arnav kept the study and had it mapped into the sprint pages (see "Decisions for Arnav"). The frontend look stays Arnav's to direct in S2 (ADR-0036).

**Built from:**
- Arnav's teardown, `C:\Users\arnav\Downloads\AI CFO competitor teardown.md` (about 30 products, read 20 Nov 2026). Every competitor fact below comes from it, so its limits apply: vendor pages only, nothing tested hands-on.
- His Nova docs (31 Oct–2 Nov): the plan, the "Console" design system, the cfo.ai comparison and the improvements backlog.
- The StratiqAI master plan and its sprint pages (20 Nov).

**How to read the "StratiqAI" columns:**
- **V1 (Sx):** the plan already has it, in that sprint.
- **V1, small add:** fits a V1 sprint with a little extra work.
- **After V1:** good, but outside V1's scope today.
- **Clashes with V1:** the plan rules it out today; Arnav decides.

---

## Summary

- **What the market has proven.** Every serious AI CFO now does the same four things: it connects read-only, keeps one model, answers from that model, and tells you first when something moves. The leaders win trust with three habits: code does the maths, every number opens to its rows, and nothing changes silently. **StratiqAI's plan already has all three** (rule 7, S9 drill-down, the S11 number checker). So StratiqAI is not behind on trust; it is behind on *channels* (Slack, MCP, mobile) and *sources* (bank, payroll, Xero).
- **The best single thing from each company** is listed in Part 1, about 30 in all. Ten of them fit V1 sprints as they stand. Five more need only small additions.
- **The best of all, combined** (Part 2), is a founder journey StratiqAI can own:
  - connect, and watch Nova read your books (Nume);
  - one sentence on Home about when the money runs out (Zeni);
  - any number opens to its rows (cfo.ai);
  - Nova shows its steps and sources, and holds back what it can't prove (cfo.ai);
  - what-ifs as a card, a three-case chart and a waterfall (cfo.ai);
  - "what to act on today", ranked (Hey Finance);
  - a morning message with one thing to watch (Nume);
  - all of it remembered with the reason (StratiqAI's own).
- **Where StratiqAI wins: a track record.** Nobody in the market publishes how often its forecasts came true. StratiqAI already saves every engine run forever (L13) and plans a back-test (S8.5.3). Put the two together and Nova can show its own hit rate, **from the first day**, by replaying the founder's 24 months of history. Combine that with decision memory ("remembers the why") and Nova's plain-English guidance, and StratiqAI has a promise no competitor makes.
- **What to avoid:** the top complaint about cfo.ai's older product was "difficult learning", so StratiqAI's plain-English-first rule is a real edge. Keep it. Also avoid claims the product can't back yet (lesson E19), and credit-based pricing.

---

## Part 1 · What each company pulled off, and the one best thing to take

"Pulled off" means what that company has achieved that the others haven't, as its own pages describe it.

### The direct AI CFOs

| Company | What they pulled off | The best thing to take | How it lands in StratiqAI |
|---|---|---|---|
| **cfo.ai (Ari)** | A real six-year-old modelling engine (ex-Runway, about $47.5M raised) with an agent on top. The most complete trust story in the market: a deterministic engine, every figure traced to the invoice, reversible writes, unverifiable figures withheld. Endorsed by YC's CEO | **Lineage to the row, and "withhold if unverified".** Also its what-if trio: scenario card, three-case chart, waterfall | **V1.** Drill-down to rows (S9.4). The number checker that blocks any figure not in the saved run (S11.3, built and parked). Decision Lab with the runway waterfall (built in the Nova demo; real in S10) |
| **Nume** | The easiest start in the market: about 5 minutes, $150 of free credit, no card. A "Learning" screen that proves value before the first question. Alerts that end in buttons | **The Learning screen:** live counters of transactions read, customers found, accounts mapped, lines matched | **V1, small add.** S4.2.6 "Reading your books" already shows per-source progress. Add Nume-style counters ("1,284 invoices read · 12 customers found · 41 accounts mapped · 22 checks passed") |
| **Fuelfinance** | A data-quality score on every reply. Flags for *opportunities*, not only problems. Agents tested on past periods before use. A clean audit log | **A "how sure" mark on every answer** | **V1.** S11 already plans a confidence label and "data as of" on answers. Make them one visible chip. Opportunity flags (good news, not only warnings) are a small add to S13's morning email |
| **Zeni** | AI plus named human accountants who sign off every close. Each correction becomes a saved rule. SOC 2 Type II. Home tiles for burn, runway and **cash-zero date** | **The cash-zero date as the headline,** and corrections that become rules | **V1.** StratiqAI's headline is already projected runway, meaning the month cash first goes below zero (L13): that *is* the cash-zero date, said in plain English. Corrections become rules in S12 (Nova's memory can be corrected or forgotten) |
| **Blink.new (Gerald)** | Live in under 60 seconds, at $22 a month. A named persona in Slack | **Speed to first value,** and a persona with a name | **Already ours:** Nova is the named persona. Use Blink as the price anchor a small founder will compare against |
| **Hello Frank** | The same shape as StratiqAI V1: an AI layer over QuickBooks and Stripe for daily cash, anomalies and runway | **Proof the narrow QuickBooks + Stripe shape is a product** | Confirms V1's scope. (Its site blocked reading, so the detail is thin) |
| **Blaze** | An agent that actually moves money: it finds the invoice, shows the amount, and pays when a person confirms | **One-tap confirm for an action** | **After V1.** V1 never writes to other systems. A safe first step: Nova *drafts* a late-invoice reminder that the founder sends themself |

### Planning tools

| Company | What they pulled off | The best thing to take | How it lands in StratiqAI |
|---|---|---|---|
| **Datarails** | Each metric defined once, so every AI answer agrees with the books | **One definition per metric** | **Already done.** The metric source map lives as code (S5.3), and the engine computes each metric once per run (S8) |
| **Abacum** | One agent as the single front door. It only sees what the user is allowed to see, and every change is proposed, then approved | **One front door; the AI sees only your rows** | **V1.** Nova is the one front door (⌘K, the console). Row-level security means Nova's tools only ever read the founder's company (S11.1) |
| **Cube** | Decks that refresh themselves with current numbers; an audit feed of who changed what | **A board report that's never stale** | **V1, small add.** Nova's Board Report screen, fed by the latest saved run (S9). A live share link is **after V1** |
| **Drivetrain** | Seven small agents, each clearly named for one job; clickable micro-demos | **Name each of Nova's skills** | **V1 (S2/S11), wording only:** "Runway check", "What if…", "Explain this number", "What changed". (The tone guide avoids the word "agent") |
| **Aleph** | Two-way sync with Excel and Google Sheets | Meet people in their spreadsheet | **After V1:** an "Export to Sheets" button is enough for founders |
| **Pigment, CFO Studio** | Custom screens on a live model (Pigment); "models calculate, AI only explains" (CFO Studio) | CFO Studio's rule | **Already ours:** rule 7 says screens and the AI never calculate |

### Finance agent platforms

| Company | What they pulled off | The best thing to take | How it lands in StratiqAI |
|---|---|---|---|
| **Concourse** | "Test on last month's data" before an automation goes live | **Prove it on the past first** | **V1.** This is the back-test (S8.5.3). Shown to the founder, it becomes Nova's track record (Part 3) |
| **ChatFin** | An activity feed of what the agent read and wrote; a materiality threshold (tiny differences are ignored) | **"What Nova looked at",** and a sensible tolerance | **V1.** Answer sources (S11). A tolerance on the Stripe vs QuickBooks tie-outs (S7.5, ADR-0045), so cents don't raise alarms |
| **Billow** | Review by exception: show only what didn't match, beside a matched count | **"1,284 matched · 3 need you"** | **V1.** The trust line on Home, plus the Action required list (S9.5, S13) |
| **Zalos** | Record a workflow once, and the agent repeats it | — | Not for seed founders |

### AI accounting ledgers and service firms

| Company | What they pulled off | The best thing to take | How it lands in StratiqAI |
|---|---|---|---|
| **Puzzle** | The clearest rule in the market: **"Ask" never changes anything; "do" always waits for approval.** A $30 entry price. A money-back guarantee (a 50% faster close, or a refund) | **Ask vs do, said out loud;** and "Send to my accountant" | **V1.** V1 is all "ask": say so on screen and on the site ("Nova reads, never changes your books"). "Send to my accountant" is already a Nova demo button, decided in S2.1.4 |
| **Digits** | An AI-run ledger with an API and an MCP server on every plan. Per-client pricing for accounting firms. A full mobile app | **An MCP server,** and an adviser plan | **After V1.** S11's read-only "facts Nova may use" tools are exactly what an MCP server would expose. The adviser plan is an owner topic |
| **Pilot** | The incumbent for US startups (3,500+ customers): people plus software, a fundraising model and a data room | **"Investor-ready", always** | **V1, partly:** the Board Report. The data room is **after V1** |
| **Minerva, Knolli** | Nothing visible yet (Minerva), or not a finance product (Knolli) | — | — |

### Founder-first and India

| Company | What they pulled off | The best thing to take | How it lands in StratiqAI |
|---|---|---|---|
| **Hey Finance** | A ranked "what to act on today" cockpit: each card has an amount, a confidence and one tap, at $5–9 a month | **The ranked action card** | **V1.** Nova's Alerts become S13's Action required, ranked High, Medium, Low, each with an amount, why it matters, and one *read-only* action ("Ask Nova", "Send to my accountant", "Mark reviewed") |
| **StartupCFO.AI** | Spend guardrails, data rooms, a team that updates KPIs monthly | Spend guardrails | **After V1** |
| **Finbooks, AI Accountant, FoundrCFOs** | India-native books, GST and Tally, sold through CA firms at a fraction of US prices | — (an opening, not a feature) | **After V1:** none of them has a model, forecasting or traceable numbers. Two of StratiqAI's three signed LOIs are Indian companies on Razorpay. India is a real V2 market, and the model is what's missing there |

---

## Part 2 · The best of all, combined into StratiqAI

This is the founder's journey, using the best idea from each company at each step. Where StratiqAI's plan or the Nova demo already has the piece, it says so.

### 1. Connect, then watch Nova read your books (S4, S6, S7)
- **One-click, read-only** QuickBooks and Stripe, with "Read-only" printed right under each source (cfo.ai, Nume). V1 already plans this.
- **The Learning screen (Nume):** live counters while the 24-month load runs: invoices read, customers found, accounts mapped, months loaded, checks passed. It's safe to close, with "we'll email you when it's ready" (S4.2.6).
- **First answer fast:** cfo.ai promises 15 minutes and Nume about 5. StratiqAI's own target is under 15 minutes from invite to first numbers (master plan §12). Hold it.

### 2. Home: one sentence, one date (S9)
- **The reading:** "Your money lasts until **January 2028**." That's the projected runway shown as a month, the cash-zero date (Zeni). Current runway sits beside it, as L13 requires.
- **Four tiles,** the "feels like home" way: Cash today, Net Cash Burn, MRR, Current runway. Each has the previous period beside it (Stripe and QuickBooks habits; Zeni's tiles).
- **The trust line:** "Synced 06:10 · 1,284 rows matched · 22 checks passed · 3 need you" (Billow, Nova's own S9 idea). Data age shows everywhere (S9.4.3).
- **Every number opens to its rows** (cfo.ai, Nume): a drawer listing the QuickBooks lines and Stripe invoices behind it (S9.4).

### 3. Ask Nova: show the steps, cite the source, hold back what's unproven (S11)
- **Steps first** (cfo.ai, Zeni): "Read Tuesday's run → checked October's spend → compared with September".
- **Source chips** on every figure, opening the rows (cfo.ai, Nume). S11 already plans them.
- **A "how sure" chip** (Fuelfinance, Zeni): High, Medium or Low, with the reason ("only 4 months of history").
- **Withheld, not guessed** (cfo.ai): if the number checker can't match a figure to the saved run, Nova says so instead of showing it.
- **The ask-only promise** (Puzzle): "Nova reads your numbers; it never changes your books."
- **"Send to my accountant"** (Puzzle, Nova demo): hands the question and its numbers to a human.

### 4. Decision Lab: what-ifs a founder can read (S10)
- **The scenario card** (cfo.ai): a name, plus 3–4 headline changes against Base ("Runway −3 months").
- **The three-case chart** (cfo.ai): Base, Best and Worst lines, matching StratiqAI's scenarios (L13).
- **The runway waterfall** (cfo.ai, built in the Nova demo): "today → change → result", in months.
- **Kept apart** (cfo.ai's branches): a Custom what-if never changes the base forecast. V1 already rules this ("save to base forecast" is not in V1).
- **Saved with a reason** (StratiqAI's own): "Why are you considering this?" That reason feeds Memory.

### 5. Memory: the why, plus Nova's track record (S10, S12)
- **Every decision** with who, when, why, Nova's prediction, and later what actually happened (Nova's Memory page; S10.4, S12).
- **Correct or forget** (Zeni and Fuelfinance's "corrections become rules"): each memory shows where it came from, with "That's wrong" and "Forget this" (S12.4).
- **The track record** (nobody has it; see Part 3).

### 6. Watch: tell me first, and only what matters (S13)
- **Action required, ranked** (Hey Finance): High, Medium, Low. Each card has an amount, why it matters, a suggested next step (Fuelfinance) and one read-only action (Nume's buttons, made safe).
- **Review by exception** (Billow): a header like "3 need you · 1,281 fine".
- **The morning email** (Nume's digest format): one headline number, the runway date, one thing to watch. Only new High and Medium items (S13.3).
- **The lock-screen preview** (Nova's Wake screen; cfo.ai's 7:04 AM message): the same email, in the shape of a phone notification.

### 7. Board Report: investor-ready on any day (S2, S9)
- Drafted from the latest saved run, never stale (cfo.ai, Cube), always on paper (Nova's print tokens).
- Plan vs actual in founder words: "We said $165K; we spent $178K" (Nova demo).
- A live share link and a data room come **after V1** (cfo.ai, Pilot).

### 8. Trust, shown and not just claimed (S14, website)
- An honest security page in Nume's format, saying only what's true of V1:
  - read-only connections;
  - tokens encrypted in Supabase Vault;
  - each company sees only its own rows (row-level security);
  - an audit log of every change;
  - your data is not used to train AI models.
- **No SOC 2 claim until there's a report** (lesson E19).

---

## Part 3 · Where StratiqAI wins

### StratiqAI's own edges (none of the 30 companies has all of them)

1. **A guide, not a tool.** Nova walks the founder through their own numbers in plain English, and can say it out loud. Everyone else is a chat box or a model. The top complaint about cfo.ai's older product was "difficult learning", and StratiqAI is built to need none.
2. **It remembers the why.** Decisions are saved with their reasons (S10, S12). Competitors remember *corrections* (Zeni, Fuelfinance) or keep *model versions* (cfo.ai), not the founder's reasoning. This is the tagline: "continuous AI finance that remembers the why behind every decision".
3. **It keeps score of itself: the strongest edge.**
   - No vendor publishes how often its forecasts were right (the teardown's bet 3).
   - StratiqAI saves every engine run forever (L13) and already plans a back-test, "as of 6 months ago" (S8.5.3).
   - So Nova can say: "Six months ago I would have said your money lasts until March 2027. Here's what happened."
   - **The teardown's main risk for bet 3 is "it needs months of history". StratiqAI solves it on day one,** because onboarding loads 24 months: replay the founder's own past, and show the hit rate on the first visit.
4. **It feels like home.** Stripe and QuickBooks words and structure (rule 6), far simpler than both.
5. **It inherits the accountant; it doesn't replace them.** "Send to my accountant" is the seed of the adviser channel that cfo.ai, Digits and Puzzle sell through.

### The teardown's six bets, judged for StratiqAI

| Bet | Fit with StratiqAI | A V1-sized slice | Verdict |
|---|---|---|---|
| 1. The CFO for AI companies | Good fit with the customer (most seed SaaS now runs on LLMs), but new connectors (OpenAI, Anthropic, cloud bills) are outside V1 | **A small one:** V1's driver drill-down already ranks spending changes by the founder's accounts *and vendors* (ADR-0047), so Nova can show and explain "AI and cloud spend" (OpenAI, Anthropic, AWS…) from QuickBooks rows. Treating it as cost of revenue needs the approved-mappings layer, which ADR-0044 makes the first addition after V1 | **Vendor view in V1; AI spend as cost of revenue right after V1; margin per customer later** |
| 2. Works before the books are clean | Bank feeds are on the "not in V1" list | Partly: say plainly how much is confirmed (tie-outs S7.5, data checks, the short-history warning L14) | **After V1** (needs bank feeds) |
| 3. A forecast track record | **The best fit of all:** saved runs plus the back-test are already in the plan | **Yes:** a "Nova's track record" panel from the back-test, on Memory and in onboarding | **Make it the hero, with memory** |
| 4. Always ready to raise | Partly: the Board Report | The Board Report from the saved run | **V1 as the report; the data room after V1** |
| 5. One flat, low price | An owner decision (DEC-16) | — | **Input for the owner call** (pricing, below) |
| 6. It finishes the job | V1 is read-only by design | Drafts only, sent by the founder | **After V1** |

### Positioning options (Arnav decides)

| Option | One line | For | Against |
|---|---|---|---|
| **A. Keep StratiqAI's founder, add the track record** (recommended) | "The AI CFO for founders who don't speak finance. It remembers why you decided, and shows how often it was right." | True of V1; uses the plan's own pieces (memory, saved runs, back-test); no competitor says it | "Founders" is contested: cfo.ai lists Founders in its nav |
| B. The teardown's wedge | "The AI CFO for AI startups, useful from the day you connect your bank" | A sharp segment; an empty niche today | Needs connectors V1 doesn't have (bank, LLM bills); an incumbent could add them in weeks |
| C. A, sold first to AI startups | A as the product; AI startups as the first customers, with the "AI and cloud spend" vendor view in V1 and the cost-of-revenue mapping right after | Focus without a new connector | Narrower early pipeline; the margin story is only complete after V1 |

---

## Part 4 · A beautiful UI: what to take and how

**Who decides:** Arnav directs every screen in S2 (ADR-0036, lesson E03). Below are options and references for that session, not decisions.

### The base Arnav already has
- **"Console" (Nova design system):** a calm instrument, not a sci-fi room.
  - Paper (light) and Graphite (dark).
  - Amber means a person; cool blue means an instrument. Nothing else gets colour.
  - Host Grotesk for words, Atkinson Hyperlegible Mono for figures.
  - **One big reading per screen.** Hairline panels; no shadows, glows or gradients.
- **Nova, the blue orb** (`ai-orb`, Nova since 2 Nov), perched beside what it's explaining. Note: the improvements backlog (item 4) says Nova and the charts are now both blue. Fix that first, so blue always means "Nova is talking about this".
- **The competitor looks to note, not copy:** cfo.ai uses warm dark brown, an editorial serif and a terminal transcript; Nume and Zeni use bright SaaS cards. Console is calmer than both, which suits a founder who is anxious about runway.

### Ten rules that make finance screens beautiful (drawn from the best of them)
1. **One sentence before one number:** "Your money lasts until January 2028", then the figure.
2. **One big reading per screen;** everything else steps down.
3. **Every number has a way down:** a source chip, and a drawer with its rows.
4. **Show freshness quietly:** "as of 06:10" in small mono, on every page.
5. **Colour means something, or nothing at all:** amber for a person, blue for an instrument, green and red only for change.
6. **Design the honest states:** "withheld", "not enough history", "syncing", "nothing needs you today". These are where trust is won.
7. **Motion only when a value changes;** Nova breathes; no page reveals.
8. **Lists by exception:** show what needs the founder, and count the rest.
9. **Every alert ends in one action,** and in V1 that action never changes data.
10. **Print-perfect reports:** the Board Report stays on paper in both modes.

### The component library to build (and where each idea comes from)

| Component | What it shows | From | StratiqAI screen |
|---|---|---|---|
| **Reading** | One large figure in mono, with its plain-English sentence above | Nova Console, Zeni tiles | Home, Health |
| **Metric tile** | Value, label, previous-period change, source chip | Stripe/QuickBooks ("feels like home"), Zeni | Home, rooms |
| **Source chip** | "QuickBooks · 14 rows", which opens the trace drawer | cfo.ai, Nume | Everywhere |
| **Trace drawer** | The formula in words, then the rows, each linking to its source | cfo.ai (lineage), Nova "Trace to source" | Any number |
| **Freshness chip** | "Data as of Tue 06:10 · synced 3h ago" | StratiqAI S9.4.3 | Top bar, answers |
| **Trust line** | "1,284 matched · 22 checks passed · 3 need you" | Billow, Nova S9 | Home |
| **Learning counters** | Live counts while the first sync runs | Nume | Onboarding (S4.2.6) |
| **Answer card** | Steps taken, the answer, source chips, "how sure", "Show the math", "Send to my accountant" | cfo.ai, Zeni, Fuelfinance, Puzzle | Ask Nova |
| **Withheld state** | "I can't confirm this number yet, because…" | cfo.ai | Ask Nova |
| **Scenario card** | A name and 3–4 changes against Base | cfo.ai | Decision Lab |
| **Three-case chart** | Base, Best and Worst lines, with Custom dashed | cfo.ai | Decision Lab, Home |
| **Runway waterfall** | Today → each change → result, in months | cfo.ai (built in Nova) | Decision Lab |
| **Action card** | Severity, amount, why it matters, a suggested next step, one read-only action | Hey Finance, Fuelfinance, Nume | Action required |
| **Exception header** | "3 need you · 1,281 fine" | Billow | Action required |
| **Memory card** | The decision, the reason, Nova's prediction, what happened, "That's wrong" / "Forget this" | Zeni (rules), StratiqAI's own | Memory |
| **Track record panel** | "Runway calls within one month: 7 of 9", each call listed | Nobody (StratiqAI's edge) | Memory, onboarding |
| **Command bar** | ⌘K "Ask Nova…" | Nova demo | Global |
| **Nova perch** | The orb beside the element it's explaining, with a subtitle line | Nova demo | Global |
| **Digest preview** | A phone-notification-sized morning message | Nume, cfo.ai, Nova Wake | Wake, email |
| **Report page** | Paper-only investor update: plan vs actual in founder words | cfo.ai, Cube, Nova Board Report | Board Report |

### Screens to go and look at before S2
- Free trials show the real interface: cfo.ai (14 days), Digits (30), Puzzle (14), Nume ($150 credit).
- Clickable tours: Drivetrain micro-demos, Puzzle's "see Puzzle" page.
- Plus your own Nova screenshots in `stratiqai-frontend\docs\screenshots\`.

---

## Part 5 · Where StratiqAI is behind, and when to close it

| Gap | Who has it | Recommended timing |
|---|---|---|
| **Slack or Teams delivery** | Nume, cfo.ai, Blink | After V1: the morning email first (S13), Slack as the first add |
| **MCP server** (your own Claude or ChatGPT can query your numbers) | cfo.ai, Zeni, Digits, Puzzle, Fuelfinance | After V1, cheap: reuse S11's read-only tools |
| **Bank feeds** | Nume (12,000+ banks), cfo.ai | After V1 (on the "not in V1" list) |
| **Xero, NetSuite, payroll, CRM** | cfo.ai, Nume | After V1, driven by design partners' stacks (owner question 11) |
| **Multi-entity** | Nume, Fuelfinance | After V1 |
| **Mobile app** | Nume, Digits | After V1 (on the "not in V1" list); the morning email covers the phone |
| **SOC 2 report** | Zeni, Drivetrain, Concourse | Only when real; never claimed early (E19) |
| **Self-serve trial** | cfo.ai, Nume, Puzzle, Digits | V1 is sales-led by design (L3: website → team → invite). Revisit after the first design partners |
| **Adviser plan** | cfo.ai, Digits, Puzzle, Finbooks | An owner decision; "Send to my accountant" is the bridge |

### Where the V1 plan clashes with what the market treats as standard (Arnav decides)
1. **Hires in scenarios are "not in V1",** yet "Can I afford to hire two engineers?" is the founder question in Nova's own plan, and the teardown's top what-if. Worth reconsidering for S10.
2. **Metric-swing and runway alerts are "not in V1".** Proactive alerts are table stakes for every direct competitor. V1's fixed checks (ADR-0059) cover part of it; a "runway moved by a month or more" item would close the biggest hole.
3. **Voice is "not in V1",** yet Nova speaking is part of what makes it a guide (DEC-15 is still open).
4. **Nova's Cash Forecast page is weekly (13 weeks),** but the V1 engine forecasts monthly for 24 months (L13). In S2, decide whether that page waits or shows monthly.

---

## Part 6 · What StratiqAI should not copy

- **A learning curve.** It was the top G2 complaint about cfo.ai's older product. Plain English first stays non-negotiable.
- **Claims ahead of the product:** integration counts nobody can check (Fuelfinance), features sold before they ship (Hey Finance), early SOC 2 dates (StratiqAI's old site, E19).
- **Credit pricing** a founder can't predict (Nume).
- **Scope creep:** Blink's CFO also trades stocks.
- **Assuming clean books.** StratiqAI reads QuickBooks, so it shares this weakness. The defences are already planned (tie-outs S7.5, data checks, the short-history warning, look-alike duplicate flags): make them visible.
- **Their looks, words and logos.** Borrow patterns, never branding (rule 6).

---

## Part 7 · Pricing, website and go-to-market notes

**Pricing (input for DEC-16 and today's owner call).**
- StratiqAI's draft plans are Design Partner $260, Early Bird $280 and Standard $400 a month.
- cfo.ai charges $375 a month billed yearly ($500 monthly), with many more sources. Zeni charges $549 with human accountants. Nume, Digits and Puzzle start at $30–65.
- The teardown finds the **middle band ($50–$300, flat) almost empty.** A Standard plan at $400 sits right beside cfo.ai with fewer sources.
- Options for the owner:
  - a flat plan in the middle band, no credits and seats free (the market norm);
  - a separate per-client price for accountants later;
  - Puzzle's money-back idea, applied to something StratiqAI can measure.

**Website (W1/W2, under Arnav's direction in S2.4).**
- **One persona page,** for founders.
- **An honest security page** (Part 2, step 8).
- **A short "Read-only. Nova never changes your books." line** next to the sources.
- **A page written for AI assistants** (cfo.ai and Digits have one). It's cheap, and helps Claude or ChatGPT recommend StratiqAI.
- **"vs" pages** only if every claim survives the claims audit.

**Channels.**
- Accountants who serve many startups: the "Send to my accountant" hand-off is the start of that channel.
- For the YC story, lead with the experience, not the feature list. A founder understands their runway in 30 seconds and sees Nova's track record. Scenarios and board reports are things cfo.ai also has.

---

## Part 8 · The real screens, and what they're built with (added 20 Nov 2026)

The parts above come from vendor page text. This part comes from opening 8 competitors' live sites in Chrome. 35 screenshots, each with what to take and where it goes, are in **`competitor-screens/README.md`**. What it changes:

- **Nume already has "Memory" in its sidebar.** "Has memory" is no longer an edge on its own. StratiqAI's claim must be the *why* behind each decision plus Nova's track record (Part 3).
- **Honest states are now market practice:** Nume marks the current month "provisional until closed", Digits says "this month is in-flight so insights may change", and Puzzle marks runway "Estimated". That confirms rule 6 in Part 4. Design these states first.
- **The best answer layout seen (Nume):** cause → cost → "What I'd do" (numbered, each with a $ value) → an offered next step → source logos → "Checked against 4,180 shipments". Use it as the S11 answer card, with V1's read-only next steps.
- **Every polished hero shows the product as live HTML, not a screenshot.** The two best (cfo.ai, Concourse) are built in code, and most others use Webflow. This supports DEC-04's recommended "rebuild in code": `apps/web` can render the real `packages/ui` components on the mock run.
- **Four website sections worth having:**
  - a three-way strip (Spreadsheets / QuickBooks / Nova), from Hey Finance;
  - "AI CFO ≠ ChatGPT or Claude", from Fuelfinance;
  - a "same answer every run" card for rule 7, from Concourse;
  - "Nothing changes in your books until you approve it", from Puzzle.
- **What they're built with:**
  - cfo.ai: Next.js, Tailwind, WorkOS, AG Grid.
  - Zeni and Digits: Vite + React apps with Google sign-in.
  - Puzzle: Auth0.
  - Most marketing sites: Webflow with GSAP.
  - Nearly everyone pairs a grotesk with a mono for numbers, as Nova's Console already does.

## Decisions for Arnav

**20 Nov 2026:** Arnav kept the study's ideas and had them mapped into the sprint pages: S2.6 and S2.7 (UI), S4.6, S8.8, S9.6, S10.6, S11.8, S12.8, S13.5, S14.7, W1.4, W2.5; the rest is under "Later (not V1)" in [`../sprints/README.md`](../sprints/README.md). **Decided the same day:** positioning **A** (L18), a simple hire input in V1 (L19), one runway item in V1 (L20). Still open below: voice and the weekly cash page (both in S2.1), the after-V1 order and pricing.

1. **Positioning:** A (recommended), B or C, in Part 3.
2. **Nova's track record as a hero feature,** shown from day one by replaying the founder's history (S8 back-test → S10/S12 screens).
3. **AI and cloud spend:** the vendor view in V1 (S8 drivers, S9 screens), and whether "AI spend as cost of revenue" becomes the first job of the approved-mappings layer after V1 (ADR-0044).
4. **The four V1 clashes** in Part 5: hires in scenarios, runway alerts, voice, the weekly cash page.
5. **After-V1 order:** Slack, MCP, bank feeds, Xero/payroll, India.
6. **Pricing input** for the owner (Part 7).

## Before committing
- [ ] Ask 5–10 seed founders who don't speak finance whether "how often Nova was right" would make them trust it more.
- [ ] Run the S8 back-test on the practice company and see whether the hit rate is something worth showing.
- [ ] Check how design partners book LLM and cloud bills in QuickBooks (which account, which vendor names). The bet 1 vendor view depends on it.
- [ ] Open the free trials (cfo.ai, Nume, Puzzle, Digits) before directing the S2 screens.
