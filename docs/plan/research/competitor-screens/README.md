> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/research/competitor-screens/README.md`. Change the source first, then run `pnpm docs:mirror-plan`.

> **Screenshots are not in the repo.** Only the written pages of the competitor study are copied; the images they link to stay in Arnav's `master-plan/research/` (internal reference only).

# Competitor screens: what to take, and where it goes

20 Nov 2026 · for Arnav · **nothing is built.** Arnav kept all of it the same day and it's now mapped into the sprint pages (see "Where these ideas land" at the end). He still directs every screen and page in S2 (S2.1.3 app screens, S2.1.8 website pages).

**What this folder is.** 35 screenshots from 8 competitors' live websites, taken in Chrome on 20 Nov 2026. Each sits in a folder named after the company. This page says what each screen shows, the best idea in it, and where StratiqAI could use it. It adds what the teardown and `../stratiqai-competitor-analysis.md` couldn't: **what the screens really look like, and what the products are built with.**

**Limits.**
- These are the products as their **marketing sites** show them: animated mock-ups and public demos. No product was signed into.
- Fonts and colours were read from each homepage's code. "Super Sans VF" and "Inter" showed up on every site because the browser adds them, so they're left out.
- The app stack comes from each product's sign-in page only.
- **Internal reference only.** Borrow patterns, never their branding, look or words (rule 6). Don't publish these images.

---

## The 10 best ideas, at a glance

| # | Idea | Seen at | Where it goes in StratiqAI |
|---|---|---|---|
| 1 | **Show the product as live HTML, not a picture.** The hero "screenshot" is real, animated UI | cfo.ai [02](01-cfo-ai/02-product-mock-hiring-scenarios.jpg), Nume [04](02-nume/04-proactive-answer-what-id-do-sources.png), Zeni [03](03-zeni/03-ai-close-confidence-live.png) | **Website, Home "product glimpses" (W1.3.1).** Render the real `packages/ui` components on the practice company's mock run (S2.2.6), so the site's product never goes stale |
| 2 | **An auto-playing demo in chapters.** Tabs or numbered steps play by themselves, and the visitor can click any one | Nume (6 tabs), Zeni (5 steps) [02](03-zeni/02-proof-row-and-step-demo.jpg) | **Website, Home "how it works" (W1.3.1):** Connect → Your numbers → Ask Nova → Decide → Nova remembers |
| 3 | **"Nothing changes in your books until you approve it."** "Ask" and "Do" badges on each AI product | Puzzle [03](04-puzzle/03-do-cowork-review-and-approve.jpg) | **Website** trust strip and Security page (W2.1.4); **app** footer line in Ask Nova. V1 is all "Ask": "Nova reads your numbers. It never changes your books." |
| 4 | **Honest states, in the open:** "figures provisional until closed", "This month is in-flight so insights may change", an "Estimated" badge | Nume [06](02-nume/06-financial-statements-pl-trend-provisional.png), Digits [04](05-digits/04-written-insights-in-flight-ask-pill.png), Puzzle [04](04-puzzle/04-cash-card-updated-2-min-ago.jpg) | **App, S9** (freshness chip S9.4.3) and the Health Check. Rule 6 of the competitor analysis ("design the honest states") is now proven market practice |
| 5 | **Every answer ends with its evidence:** source logos plus "Checked against 4,180 shipments in Shopify" | Nume [04](02-nume/04-proactive-answer-what-id-do-sources.png) | **App, S11 answer card:** "Checked against 1,284 QuickBooks rows and 212 Stripe invoices" |
| 6 | **Same answer, every run:** Run 1, 2 and 3 all show $4,218,307.12 with green ticks, labelled "Deterministic. Logged for audit." | Concourse [02](08-concourse/02-three-pillars-deterministic-math-card.jpg) | **Website**, How it works or Security: the clearest picture of rule 7 (code does the maths) |
| 7 | **"AI CFO ≠ ChatGPT or Claude"**, a two-column comparison | Fuelfinance (text below) | **Website**, How it works or FAQ. Every founder will ask "why not just ask ChatGPT?" Must pass the claims audit (W1.1.2) |
| 8 | **A three-way strip:** Spreadsheets / Accounting software / us | Hey Finance [01](06-hey-finance/01-hero-three-way-positioning-strip.jpg) | **Website**, just under the Home hero: Spreadsheets go stale · QuickBooks records the past · **Nova tells you what it means and remembers why you decided** |
| 9 | **A ranked "What to act on" list** with one status pill per row | Hey Finance [02](06-hey-finance/02-cockpit-what-to-act-on-entity-switch.jpg), Fuelfinance [03](07-fuelfinance/03-alert-and-opportunity-cards.jpg) | **App, S13** Action required, and the morning email. Fuelfinance also flags good news ("Opportunity"), not only problems |
| 10 | **A no-login, clickable demo** ("Launch demo", then "Take the tour" or "I'll explore myself") | Digits [03](05-digits/03-interactive-demo-tour-or-explore.jpg) | **Website**, Product page (W2.1.3), once S2 has the mock run: a `demo.stratiqai.ai` showing the practice company. Digits ships a hosted HTML copy of its app in an iframe |

---

## 01 · cfo.ai (Ari)

**Built with.** The site is Next.js with Tailwind and loads nothing from third parties on the homepage. The product mock is real HTML, SVG and canvas. The app (`app.cfo.ai`) is Next.js, signs in through **WorkOS**, and uses **AG Grid** for its spreadsheet-like model grid.

**Look.** Warm and editorial:
- Colours: paper `#F6F2E8`, ink `#17150F`, night `#272520`, hairline `#ECE8DB`.
- Type: a light serif display (Reckless, 72px, weight 300), Söhne body text, Geist Mono for small labels.
- Background: a woven-texture canvas.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-human-agent-toggle](01-cfo-ai/01-hero-human-agent-toggle.jpg) | Hero with an "I work at a company / I'm a fractional CFO" switch, plus a "Human / Agent" switch fixed bottom right | **Two audiences, one switch.** The Agent version rewrites the site for AI assistants | Website: one founder audience is enough (Part 7); the **AI-readable page** is cheap to add in W2 |
| [02-product-mock-hiring-scenarios](01-cfo-ai/02-product-mock-hiring-scenarios.jpg) | Three-pane app: Ari chat (left), canvas (centre), scenario panel (right) | **The full scenario screen:** 3 KPI tiles with a sparkline and "+$1.40M vs. Current Plan"; chart toggle ARR / Operating Income / Cash; Upside / Base / Downside / Current Plan rows with values; a start-month picker with "Pays back in 11 months". In chat: source chips (Stripe, Salesforce, Rippling) and a step checklist ("Refresh actuals… Extend forecast… Model two account executives") | App, **Decision Lab (S10)** and **Ask Nova steps (S11)**. Note "hires in scenarios" is a V1 clash (Part 5) |
| [03-story-messy-excel](01-cfo-ai/03-story-messy-excel.jpg) | "Most companies run on a file like this.": `Board_Package_Q4FY26_vF_FINAL_v27.xlsx`, read-only | **Tell the problem as a story the visitor recognises** | Website, Home "the problem" (W1.3.1). StratiqAI's version: the founder's QuickBooks P&L they don't understand, turned into one Nova sentence |
| [04-story-formulas-revealed](01-cfo-ai/04-story-formulas-revealed.jpg) | The same file, with every cell flipped to its formula | Scroll-driven reveal | Same section, optional |
| [05-story-terminal-agent-struggles](01-cfo-ai/05-story-terminal-agent-struggles.jpg) | A terminal agent "tracing the chain" across five sheets, "Digging again" | Shows why generic AI fails on finance | Website, the "≠ ChatGPT" section (idea 7) |

## 02 · Nume

**Built with.** The site is Webflow with GSAP animation and carries heavy ad tracking: HubSpot, Meta, LinkedIn, Reddit, X and Microsoft Clarity. The app's address wasn't found.

**Look.** Calm and light:
- Colours: off-white `#FAF9F8`, ink `#202020`, dark green `#234923`, with a cyan accent.
- Type: Aeonik Pro (80px, weight 400), with Aeonik Mono for labels.
- The demo sits in a dark frame with a soft blue blur behind it.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero](02-nume/01-hero.jpg) | "Hire Nume / Your AI CFO", "Onboard in 5 minutes", a tabbed demo | **Hiring language,** and an onboarding time promised next to the CTA | Website hero: say the real number from master plan §12 ("first numbers in under 15 minutes") only once it's measured |
| [02-chat-home-suggested-questions](02-nume/02-chat-home-suggested-questions.jpg) | "What should we be working on, Tom?", a question typing itself, 3 suggested questions, history grouped Today / Yesterday | **The sidebar:** New chat, Scheduled Tasks, **Memory**, Budget, Live views (Financial statements, Canvases), Search chat history | App, **Ask Nova (S11)**. ⚠ **Nume already has a "Memory" item in its sidebar.** StratiqAI's edge has to be "remembers *why* you decided, and how often Nova was right", not just "has memory" |
| [03-collaboration-mentions-share](02-nume/03-collaboration-mentions-share.png) | @mention the COO, "Sarah was notified in Slack", a task "worth 1.4 months of runway", Share with an external accountant ("Can comment") | **A task priced in runway months;** a runway chart with a "3 months of runway" danger line and a cash-zero marker | App: the **danger line and cash-zero marker** fit S9's runway chart. Mentions, tasks and sharing come after V1. Accountant sharing is the natural next step after "Send to my accountant" |
| [04-proactive-answer-what-id-do-sources](02-nume/04-proactive-answer-what-id-do-sources.png) | An unprompted analysis: impact bars ("13% of drop"), the cause in plain words, "**What I'd do**" with 3 numbered steps each worth $, then an offer: "Want me to model it… or draft the note?" | **The best answer layout seen:** cause → cost → what I'd do → next step → sources → "Checked against N rows" | App, **S11 answer card** and S13 Action required. In V1, Nova offers only read-only next steps |
| [05-canvas-sankey-cash-just-landed](02-nume/05-canvas-sankey-cash-just-landed.png) | A "Where the money goes" Sankey (revenue → cost groups → profit), Cash "Updated 2 min ago · bank sync", a "Live" pill, a "Just landed" feed, saved views as tabs | **"Just landed"** (the last few payments in and out) and the **Sankey** | App: "Just landed" from Stripe payouts and QuickBooks fits Home (S9). The Sankey fits Spending, after V1 if time is short |
| [06-financial-statements-pl-trend-provisional](02-nume/06-financial-statements-pl-trend-provisional.png) | P&L with folding groups, a **sparkline trend column**, the current month in italics, "September is in progress, figures provisional until closed", a Range picker and a Compare picker | The provisional-month treatment, and trend sparklines inside a table | App, **financial statements room (S9)**. This is the "feels like home" QuickBooks shape, made calmer |
| [07-works-where-you-do-teams-alerts](02-nume/07-works-where-you-do-teams-alerts.png) | Nume inside Microsoft Teams: alert cards with "Show me" and "Remind me at noon" | Alerts that end in a button | After V1 (Slack/Teams). The **morning email (S13)** uses the same one-button format |

## 03 · Zeni

**Built with.** The site is Webflow with GSAP and Lottie. The app (`app.zeni.ai`) is a **Vite + React** single-page app with Google sign-in.

**Look.**
- Colours: dark teal `#162324`, with light beams and stars behind the hero.
- Type: Manrope (100px, weight 600), Inconsolata mono.
- Gradient text on "done for you". Light app cards on the dark page.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-email-capture-tour](03-zeni/01-hero-email-capture-tour.jpg) | Work-email field inside the hero, "30-minute call · See Zeni on your own numbers · No commitment", "Take the tour: watch the AI close a month" | **The early-access form inside the hero,** with the three reassurances under it | Website, Home hero → W2.2 early-access form |
| [02-proof-row-and-step-demo](03-zeni/02-proof-row-and-step-demo.jpg) | G2 badges, "1,000+ companies", "SOC 2 Type II", then "01 AI does the work · 02 Experts make it smarter · 03 AI CFO answers" | A three-part story strip above the demo | Website: Connect · Nova reads · Nova remembers. **No proof numbers until they're real** (E19) |
| [03-ai-close-confidence-live](03-zeni/03-ai-close-confidence-live.png) | Live categorising: a **sparkle chip** for AI-assigned categories, a "Thinking" chip, an **AI confidence bar with %** | **The "AI did this" mark, and confidence on each row.** Floating callouts ("AI Accountant does the work", "Experts check it") explain the demo | App: the "how sure" chip (S11); the look-alike duplicate flags (S9). Website: **callouts beside the demo** |
| [04-reconcile-ai-vs-accountant-progress](03-zeni/04-reconcile-ai-vs-accountant-progress.png) | Close progress "62%", split **By AI 50% · By your accountant 12%**. A reviewed row loses its sparkle | Shows the human's part next to the AI's | App: Memory and Action required, telling "Nova found" apart from "you confirmed" (S12.4) |
| [05-ai-cfo-side-panel](03-zeni/05-ai-cfo-side-panel.png) | The AI CFO slides in from the right over any screen, with "Books closed through Oct 31" | **The AI panel shows how fresh its data is in its header** | App, Nova console (S2.1.4): "Numbers as of Tue 06:10" in the console header |
| [06-numbers-band](03-zeni/06-numbers-band.jpg) | Five big numbers: $20B+, 93.8%, Daily, 70+ hrs, 4.7/5 | A clean numbers band | Website, **later**, only with true numbers |

## 04 · Puzzle

**Built with.** The site is Webflow with GSAP and 3 videos. It loads an OpenAI ads pixel. The app signs in through **Auth0** (`auth.puzzle.io`).

**Look.**
- Colours: lavender and deep purple sections, with a black CTA button.
- Type: Haskoy body, General Sans, and JetBrains Mono for the eyebrow line.
- A top announcement bar: "Puzzle MCP is live: Connect your books to Claude and ChatGPT."

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-mcp-banner-proof-numbers](04-puzzle/01-hero-mcp-banner-proof-numbers.jpg) | A question as the headline ("Accounting platform or accounting services?"), "14-day free trial", a proof-number row, an **announcement bar** | The announcement bar | Website layout (W2.1.1): a slot for launches ("Nova now remembers why you decided") |
| [02-ask-chat-answer-with-metric-tiles](04-puzzle/02-ask-chat-answer-with-metric-tiles.jpg) | "AI Chat **[Ask]**". The answer is one sentence plus **3 mini tiles** (Cash $1.84M · Burn $118K/mo · Runway 15.6 mo). Next question: "Am I ready to raise?" | **Numbers as tiles inside the answer,** not buried in the paragraph | App, **S11 answer card:** each tile carries its source chip |
| [03-do-cowork-review-and-approve](04-puzzle/03-do-cowork-review-and-approve.jpg) | "AI Cowork **[Do]**": "14 active subscriptions · $9,840/mo · Ready for review", flags ("No usage in 60 days", "Duplicate seats"), **Review and approve** / **Send to my accountant**, and "Nothing changes in your books until you approve it." | **Ask vs Do said out loud,** and the accountant button | Website trust line. App: "Send to my accountant" (S2.1.4). A subscription finder is after V1, but S9's vendor view can already **show** unused-looking subscriptions |
| [04-cash-card-updated-2-min-ago](04-puzzle/04-cash-card-updated-2-min-ago.jpg) | A cash card with "Updated 2 min ago" and a runway date marked **Estimated** | Freshness and certainty on the card itself | App, Home tiles (S9) |

## 05 · Digits

**Built with.** The site is **Astro 7**, with Lottie, a Vimeo video, and an **interactive demo**: a hosted HTML copy of the app (`interactive-demo/digits-demo.html`) in an iframe. The app (`my.digits.com`) is a Vite-built single-page app with Google sign-in.

**Look.**
- Colours: mint `#00FFBE` on white with a soft pastel gradient.
- Type: Stabil Grotesk, mixing light (300) and heavy weights in one headline.
- Hero: a laptop and a phone shown together, with the sidebar floating outside the laptop.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-launch-demo-button](05-digits/01-hero-launch-demo-button.jpg) | "Get started" next to **"Launch demo"** | A second CTA that needs no form | Website Home: "See Nova on a sample company" |
| [02-laptop-phone-ledger-vendor-logos](05-digits/02-laptop-phone-ledger-vendor-logos.jpg) | Ledger with **vendor logos on every row**, a floating "Ask Digits…" pill, phone and laptop together | Vendor logos make rows scannable | App, trace drawer rows (S9.4) and the vendor view (ADR-0047) |
| [03-interactive-demo-tour-or-explore](05-digits/03-interactive-demo-tour-or-explore.jpg) | Demo opens: "**Take the tour**" or "**I'll explore myself**" | Two ways into a demo | Website Product page (W2.1.3), once the mock run exists |
| [04-written-insights-in-flight-ask-pill](05-digits/04-written-insights-in-flight-ask-pill.png) | "Expenses Analysis": "You spent 3.29% ($2,348) less on Operating Expenses…", **notable changes 1–4**, each with a vendor, the warning "**This month is in-flight so insights may change**", Live Runway "**Profitable!**" | **Insights written as sentences,** generated from the numbers | App, Home and Spending (S9): the driver drill-down (ADR-0047) shown as Digits does. Text is filled from the saved run, so no maths happens in the screen |

## 06 · Hey Finance

**Built with.** A hand-coded static site with no framework and only Google Tag Manager.

**Look.**
- Dark `#0F0F11` background, with cyan and green accents.
- Type: Space Grotesk headlines (72px, weight 700), Inter body, DM Mono numbers.
- Public Roadmap and Improvements pages.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-three-way-positioning-strip](06-hey-finance/01-hero-three-way-positioning-strip.jpg) | "Still running your company on spreadsheets?", then **Spreadsheets / Accounting software / Hey Finance** | Positioning in one glance | Website, under the Home hero (idea 8) |
| [02-cockpit-what-to-act-on-entity-switch](06-hey-finance/02-cockpit-what-to-act-on-entity-switch.jpg) | Cash / Receivables / Runway tiles, "**What to act on · 6 items**" with pills (Due 12d, Overdue, Approve, Collected, 23 days), a "**Due today · 6**" badge, an entity switch (Consolidated / Dubai / India) | **A count of what needs you, in the top bar** | App, S13 Action required, plus a badge in the top bar. The entity switch is after V1 (multi-entity), useful for the India LOIs |

## 07 · Fuelfinance

**Built with.** The site is Webflow with GSAP and an animated chat bubble ("Wondering what Fuel can do for you?").

**Look.**
- Black background, purple `#5A58FF`, green CTA.
- Type: loud display faces (MTV Gravity Grotesk, Rooftop).
- Headlines reveal word by word as you scroll.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-dashboard-ai-cfo-skill-tiles](07-fuelfinance/01-dashboard-ai-cfo-skill-tiles.jpg) | A dashboard with the AI CFO panel open on **5 starter tiles**: Analyze my data, Model What-Ifs, Optimize Costs, Build Board Report, Benchmark Metrics | **Name each of the AI's skills** | App, Nova's empty state (S2.1.4, S11): Runway check · What if… · Explain this number · What changed |
| [02-what-if-accuracy-badge-clarifying-question](07-fuelfinance/02-what-if-accuracy-badge-clarifying-question.jpg) | A what-if answer with numbers highlighted red and green, "**AI Data Accuracy 90%**", then a **Clarification Question**: "Should I project long-term savings…?" | **Nova asks one question before guessing** | App, S11: when a what-if is unclear, Nova asks one multiple-choice question. Show "how sure" as High / Medium / Low with a reason, not a made-up % |
| [03-alert-and-opportunity-cards](07-fuelfinance/03-alert-and-opportunity-cards.jpg) | "Alert: Margin slipped to 42% from 48%", "Opportunity: annual billing could improve cash by $18K", "Over-dependent on 3 customers", "Enterprise revenue up 25%" | **Good news gets a card too** | App, S13 and the morning email. Customer concentration is something StratiqAI can compute from Stripe |
| [04-scroll-reveal-credibility-line](07-fuelfinance/04-scroll-reveal-credibility-line.jpg) | "We've managed finances for 500+ businesses. Now we've taught AI to do the same." | One big credibility line | Website, About: StratiqAI needs its own true line |

**"Why AI CFO ≠ ChatGPT or Claude" (Fuelfinance's own text, summarised).**
- **Fuel AI:** knows your metrics, business model and benchmarks; is connected to your books; is validated and checked for anomalies, comes with an accuracy score, and has humans behind it.
- **ChatGPT and Claude:** generic answers, no direct access to your financial data, no guarantees, can make things up.

StratiqAI's honest version: *connected read-only to QuickBooks and Stripe · every number computed by code and traced to its rows · remembers your decisions and why · shows how often it was right.*

## 08 · Concourse

**Built with.** The site is Next.js with Tailwind, has a video, and uses photo backgrounds with UI cards floating on top.

**Look.**
- Colours: white, ink `#0D1018`, blue `#1F49DB`.
- Type: Season Mix display, Zalando Sans body.
- Architecture photos sit behind the product cards.

| File | What it shows | Best idea | Where in StratiqAI |
|---|---|---|---|
| [01-hero-photo-logo-strip](08-concourse/01-hero-photo-logo-strip.jpg) | A photo hero, "Book your onboarding", a scrolling logo strip | — | Not for a seed-founder site |
| [02-three-pillars-deterministic-math-card](08-concourse/02-three-pillars-deterministic-math-card.jpg) | Three pillars: Frontier models · **Deterministic math** (Run 1/2/3 the same) · A system of action | **The trust picture** | Website (idea 6): "The AI explains. Code does the maths. Same answer, every time." |
| [03-three-pillars-workflow-steps](08-concourse/03-three-pillars-workflow-steps.jpg) | Workflow cards: Data connected → Files → Prompt → Generate invoice → Send a message | A workflow drawn as a short vertical chain | Website, How it works: QuickBooks + Stripe → Nova reads → your numbers → Ask → Remember |

---

## How they build it, side by side

| Company | Marketing site | Animation | App | Sign-in |
|---|---|---|---|---|
| cfo.ai | **Next.js + Tailwind**, product drawn in HTML | Custom, canvas | Next.js, **AG Grid** | **WorkOS** |
| Nume | Webflow | GSAP | Not found | — |
| Zeni | Webflow | GSAP, Lottie | **Vite + React** SPA | Google |
| Puzzle | Webflow | GSAP, video | (behind sign-in) | **Auth0** |
| Digits | **Astro 7** | Lottie, Vimeo, an iframe demo | Vite-built SPA | Google |
| Hey Finance | Hand-coded static | CSS | — | — |
| Fuelfinance | Webflow | GSAP | — | — |
| Concourse | **Next.js + Tailwind** | Video | — | — |

**What this means for StratiqAI.**
1. **DEC-04 (rebuild the site in code, or redo it in Framer).**
   - Most competitors use Webflow, but the two most polished product heroes (cfo.ai, Concourse) are built in code.
   - StratiqAI's Nova components will live in `packages/ui` (S2.2.2), so a code-built `apps/web` can show the **real** components on the mock run (S2.2.6). Its product glimpses would never drift from the app.
   - That supports the plan's recommended option: rebuild in code.
2. **The same type pairing everywhere.** Nearly every competitor pairs a grotesk with a mono for numbers and labels (Aeonik + Aeonik Mono, Space Grotesk + DM Mono, Söhne + Geist Mono). Nova's Console (Host Grotesk + Atkinson Hyperlegible Mono) is in line with the market, so keep it.
3. **Colour.**
   - Most competitors use one accent on warm off-white (cfo.ai, Nume) or dark (Zeni, Hey Finance, Fuelfinance).
   - Console's "amber means a person, blue means an instrument" rule is stricter than all of them. That's a strength.
4. **Tracking.**
   - Nume and Puzzle load 6–8 ad trackers each; cfo.ai's homepage loads none from third parties.
   - W2.4.3 already asks for privacy-friendly analytics. cfo.ai shows a polished site doesn't need trackers.
5. **Sign-in.** WorkOS, Auth0 and Google are all in use. StratiqAI's Supabase Auth plus invite links (S3) is fine for V1, and Google sign-in is a cheap later add.
6. **Grids.** cfo.ai uses AG Grid for its model. V1's statements are plain tables, so no grid library is needed yet.
7. **A no-login demo.** Digits ships a hosted HTML copy of its app. StratiqAI can do better: deploy `apps/app` in a demo mode on the practice company (`demo.stratiqai.ai`), after S2.

## Where these ideas land: by sprint

**Mapped into the sprint pages on 20 Nov 2026.** Arnav: "Keep it and map everything in Sprint 2, where we are building the frontend. Also map anything which we need in different sprints." Each sprint now has a "From the competitor study" chunk: S2.6 (the app's UI), S2.7 (the website's UI), S4.6, S8.8, S9.6, S10.6, S11.8, S12.8, S13.5, S14.7, W1.4 and W2.5. What's outside V1 is listed in [`../../sprints/README.md`](../../sprints/README.md). The table below is the short version.

| Sprint / block | Ideas from this folder |
|---|---|
| **S2.1.3 / S2.1.4** (Arnav directs screens and the companion) | Nova console slides in with "as of" in its header (Zeni 05); named skill tiles as the empty state (Fuel 01); the floating "Ask Nova…" pill as well as ⌘K (Digits 02) |
| **S2.1.8 / W1.3.1** (website pages, Home wireframe) | Live-HTML product hero (1); chaptered auto-play demo (2); three-way strip (8); the problem as a story (cfo.ai 03); "≠ ChatGPT" (7); deterministic-math card (6); early-access field in the hero (Zeni 01); announcement bar (Puzzle 01) |
| **S9** (dashboard on real numbers) | Honest states (4); "Just landed" feed (Nume 05); P&L with sparkline trend column and provisional month (Nume 06); insights written as sentences with vendor icons (Digits 04); runway danger line and cash-zero marker (Nume 03); "Updated 2 min ago" / "Estimated" on tiles (Puzzle 04) |
| **S10** (scenarios) | cfo.ai's scenario screen: KPI tiles with "vs Base", case rows, start-month picker with payback (cfo.ai 02) |
| **S11** (grounded chat) | Answer layout: cause → cost → what I'd do → next step → sources → "Checked against N rows" (5, Nume 04); metric tiles inside the answer (Puzzle 02); a step checklist (cfo.ai 02); one clarifying question (Fuel 02) |
| **S12** (memory) | Show "Nova found" vs "you confirmed" (Zeni 04). Sharpen the edge, since Nume already has "Memory" in its sidebar (Nume 02) |
| **S13** (Action required, morning email) | Ranked list with status pills and a top-bar count (Hey Finance 02); Opportunity cards as well as Alerts (Fuel 03); one button per alert (Nume 07) |
| **W2.1.3–W2.1.4** (Product and Security pages) | No-login demo (10); "Nothing changes in your books…" (3) |
| **After V1** | Mentions, tasks, sharing with an accountant (Nume 03); Slack/Teams cards (Nume 07); Sankey (Nume 05); entity switch (Hey Finance 02); subscription finder (Puzzle 03) |
