> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S2 · The frontend, Nova-based, directed by Arnav

[Master plan](../README.md) · [All sprints](README.md) · previous: [S1](S01-skeleton-that-runs.md) · next: [S3](S03-accounts-invites-and-the-admin-console.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · the walk's notes: [end of this page](#the-walk-briefing-arnavs-words-what-was-done)

## In simple words

The frontend. Arnav's own Nova dashboard (built for the YC demo) becomes the base of the app. Arnav opens every frontend piece (Nova's screens, onboarding, the admin console, the website) and directs how it should look; then it is built exactly that way. Nothing is deleted until he decides.

## Where it stands (23 Nov 2026)

**23 Nov:** Arnav said "lets start s3"; S3 is briefed, but on his answer **"Do them before S3"** he first runs S2's open items: the manual test list, the founder test with his own skill, and S2's 55 GitHub issues (on his word). S2 is not closed yet.

**Later on 23 Nov:** the test list was started (the app and website ran, Home loaded clean), then Arnav: **"park these checks and start sprint 3"**. S2 closes with its open items **parked**: the manual test list (none ticked yet), the founder test, and the 55 GitHub issues.


Rewritten on 20 Nov (the frontend reset). The old S2 work (design tokens, components, draft specs, the parked prototype) exists and is kept.

**Started in the walk on 20–21 Nov.** Explained at the end of this page. Housekeeping done on Arnav's answers (one file per sprint, the plan copy refreshed, the research pages copied, the 29 old S2 issues marked "(old)" and closed). Next: S2.0, Nova shown running, waiting for Arnav's direction. No S2 block is built yet.

**Found 20 Nov, settled 21 Nov:** 18 of this page's 55 block IDs had been used by old S2 GitHub issues with different text, so the issue script would have skipped them. Arnav: "if it is a conflict then mark them all and close them".

## Dependencies

| | |
|---|---|
| **Needs these sprints first** | [S1](S01-skeleton-that-runs.md) |
| **Needs from outside** | Arnav's direction on every piece. The Nova frontend in `..\stratiqai-frontend\` as the input. |
| **Sprints that need this one** | [S4](S04-onboarding-and-billing.md), [S9](S09-dashboard-on-real-numbers.md), [S10](S10-scenarios-and-financial-memory.md), [S11](S11-grounded-ai-cfo-chat.md), [S12](S12-memory-that-compounds-the-hero.md), [W3](W3-launch-the-site.md) |
| **Note** | S3's restyle (S2.3.2) and the website redo (S2.4, which reopens W1 and W2) happen inside S2. |

## The plan: goal, demo, chunks and blocks

> **Rewritten 20 Nov 2026 (the frontend reset).** S2 was "Feels like home, designed": a new design system, screen specs and a clickable prototype. Arnav didn't like the frontend built that way during the overnight run and stabilization. He decided that his own Nova frontend becomes the base of the app (L15), that he directs every frontend piece himself (L16), and that the AI CFO is called Nova (L17). The old S2 work is listed in S2.0 and kept, not deleted.

**Goal:** the app's frontend is Nova, ported into the real app and shaped the way Arnav directs. Every frontend piece that exists today (the website, onboarding, the admin console, the app's look) has been opened by Arnav and decided: keep, change, replace with Nova, or retire.

**Done when (demo):**
1. Nova's screens run inside `apps/app` (Next.js), signed in, on mock practice-company numbers that have the same shape as a saved engine run.
2. Every row in the S2.1 list has Arnav's decision written down, and the changes he asked for are built.
3. The look (tokens, type, motion, the Nova mascot) lives in `packages/ui`, and the `/design` gallery shows it.
4. The website matches the new look and Arnav's direction.
5. Arnav says the frontend is his. Then the first-look test (cash, runway and MRR in under 10 seconds) runs with 2–3 founders.

**Sections:** §2 leads; §1 (website), §6 (Nova's chat and companion), §3 (admin screens). **Depends on:** S1. **Pace:** Arnav's; one piece at a time, each started on his word.

**How S2 runs:**
- In a new session, started by Arnav.
- One piece at a time. Arnav opens the piece, says what he wants, and the session builds exactly that, then shows it to him.
- **Nothing is deleted** without Arnav saying so, piece by piece. Work that is replaced moves to an `archive/*` branch or folder; it is never thrown away.

### S2.0 · What exists today (kept until Arnav decides)

| Piece | Where | Built in |
|---|---|---|
| **The Nova frontend** (the base) | `..\stratiqai-frontend\` (Vite + React 19, Tailwind, Three.js, Framer Motion, Recharts, Zustand). Pages: Wake, Boot, Command Center, Decision Lab, Health Check, Cash Forecast, Alerts, Memory, Connections, Board Report. Nova: 3D core, mascot (Holo Tally in Gold), companion, console, voice. Design system "Console" (Paper and Graphite modes; amber = a person, cool blue = an instrument) | Arnav, 31 Oct to 2 Nov, for the YC demo |
| The YC demo video | `..\yc-video\` (`out/stratiqai-yc-demo.mp4`) | Arnav, Nov |
| The website | `apps/web` (warm paper, ink, petrol accent) | W1, W2 (overnight run; baseline in ST6) |
| The app's look and component set | `packages/ui` (`tokens.css`, components); gallery at `localhost:3000/design` | S2.4 (overnight run) |
| Principles, sidebar rooms, vocabulary, 12 screen specs (drafts) | `docs/design/` | S2.1–S2.5 (overnight run; drafts since ST2) |
| The clickable prototype | branch `parked/s2-6-prototype` | S2.6 (overnight run) |
| The admin console screens | `apps/app` → `/admin` | S3.4 |
| Sign-in and set-password screens | `apps/app` | S3.2 |
| The familiarity study (Stripe walkthrough; QuickBooks waits for the Intuit sandbox) | `docs/design/familiarity/` | S2.2 |
| cfo.ai ideas | `docs/website/reference-cfo-ai.md` | ST6 |

### S2.1 · Arnav opens each piece and directs it

One block per piece. Each block: Arnav looks at it (running locally), says what he wants, the decision is written in `docs/design/direction.md`, and the build follows in S2.2 to S2.5. The order is Arnav's; this is a suggestion.

| ID | Block | Done when |
|---|---|---|
| S2.1.1 | `DEC` Nova as a whole: what stays exactly as in the YC demo, what changes. Includes L9 "feels like home" (Stripe and QuickBooks structure): keep it, blend it with Nova's Command Center, or drop it | Written in `direction.md` |
| S2.1.2 | `DEC` Nova's look: Console tokens, type, Paper and Graphite modes, motion; the mascot (Holo Tally in Gold or another from `docs/mascot-options/`) | Written |
| S2.1.3 | `DEC` Nova's screens, one by one: Command Center, Cash Forecast, Health Check, Decision Lab, Alerts, Memory, Connections, Board Report, Wake and Boot. For each: keep, change, or later (Board Report and the Wake/Boot intro aren't in the V1 list yet) | One decision per screen |
| S2.1.4 | `DEC` Nova's companion: roaming, briefing, the command bar (⌘K), "Show the math", "Send to my accountant", and whether Nova speaks in V1 (DEC-15) | Written |
| S2.1.5 | `DEC` The sidebar and page list: Nova's pages vs the drafted rooms (Home, Cash & runway, Revenue, Spending, Scenarios, Ask; Action required, Connections, Settings) | Written in `docs/design/ia.md` |
| S2.1.6 | `DEC` Onboarding (the 8 steps: set password → welcome → company details → plan & card → QuickBooks → Stripe → reading your books → first look) in Nova's look | Written |
| S2.1.7 | `DEC` The admin console (your team's side) in Nova's look, or kept plain | Written |
| S2.1.8 | `DEC` The website: each page (Home, How it works, Product, Security, Pricing, About, Blog, Get early access), its message and its look; the cfo.ai ideas | One decision per page |
| S2.1.9 | `DEC` What happens to the pieces Arnav doesn't keep: the old tokens and components, the draft specs, the prototype branch (archived, never deleted without his word) | Written |

### S2.2 · Bring Nova into the real app

| ID | Block | Done when |
|---|---|---|
| S2.2.1 | Copy the Nova source into the repo as a read-only snapshot (for example `reference/nova/`), so every session can read it; the original folder stays untouched | Snapshot merged |
| S2.2.2 | `FE` Port Nova's look into `packages/ui`: tokens (Paper and Graphite), fonts, motion, the base components (`ui.tsx`), charts (runway chart, waterfall, sparkline, mini projection, source trace) | In the `/design` gallery |
| S2.2.3 | `FE` Port the Nova mascot and core (Three.js) as `packages/ui` components, loaded only where used so pages stay fast | In the gallery; page speed checked |
| S2.2.4 | `FE` Port the app shell (`AppShell`), the top bar, Brief me, mute and the mode switch into `apps/app` | Shell runs signed in |
| S2.2.5 | `FE` Port each screen Arnav kept in S2.1.3 into the Next.js routes, with the changes he asked for | Each screen runs locally |
| S2.2.6 | `BE` A mock "saved run" for the practice company in the engine's output shape. Screens read only from it, never from Nova's in-browser engine (`src/engine`) or sample numbers (`src/data`), which are not ported (rule 7). S9 swaps the mock for real saved runs | No sums in screen code; a lint or test proves it |
| S2.2.7 | `FE` Nova's companion and console as UI only, with canned answers marked "demo"; the grounded answers arrive in S11 and memory in S12 | Works on the mock run |

### S2.3 · Onboarding and admin in the new look

| ID | Block | Done when |
|---|---|---|
| S2.3.1 | `FE` Onboarding screens designed in the new look from S2.1.6 (S4 builds their logic) | Specs in `docs/design/screens/onboarding.md` |
| S2.3.2 | `FE` Sign-in, set password and the admin console restyled as S2.1.7 says | Built; the existing tests still pass |

### S2.4 · The website, redone

| ID | Block | Done when |
|---|---|---|
| S2.4.1 | `FE` `apps/web` restyled in the new look, page by page, as S2.1.8 says (the W lane's W1 and W2 are reopened for this) | Each page approved by Arnav |
| S2.4.2 | `TEST` The early-access form still sends leads to the admin console, end to end | Playwright green in CI |

### S2.5 · Checks and the first-look test

| ID | Block | Done when |
|---|---|---|
| S2.5.1 | `TEST` Accessibility (contrast in both modes, keyboard, focus, labels) and reduced motion (the mascot and core calm down) | Automated check passes |
| S2.5.2 | `TEST` Page speed with Three.js on the page (budget written first) | Budget met |
| S2.5.3 | `TEST` First-look test: find cash, runway, MRR and the biggest cost; ask Nova one question. Run with 2–3 founders | Findings in `docs/design/first-look-test.md` |
| S2.5.4 | `DOC` Screen specs updated to what was built and marked frozen; `docs/design/README.md` says which old drafts were replaced | Specs frozen |

### S2.6 · From the competitor study: the app's pieces, on the mock run

> **Added 20 Nov 2026, on Arnav's word:** "Keep it and map everything in Sprint 2, where we are building the frontend. Also map anything which we need in different sprints, like Sprint 8, Sprint 10, 11, 12, and 13." The ideas, with screenshots, are in [`../research/competitor-screens/README.md`](../research/competitor-screens/README.md); codes like "Nume 06" name the screenshot. **These blocks say what to build. How each one looks is still Arnav's call (S2.1, lesson E03).** Each piece is built in `packages/ui` on the mock saved run (S2.2.6); the sprint in square brackets wires it to real data later.

| ID | Block | Done when |
|---|---|---|
| S2.6.1 | `FE` **Honest states, designed first:** an "as of" freshness chip; the open month in italics with "This month isn't closed yet, so these figures may change"; an "Estimated" badge; "Withheld: I can't confirm this number yet, because…"; "Not enough history yet"; "Syncing"; "Nothing needs you today" (Nume 06, Digits 04, Puzzle 04, cfo.ai) [S9.6.1] | Each state in the `/design` gallery, approved by Arnav |
| S2.6.2 | `FE` Metric tile: value, plain-English label, change vs the previous period, sparkline, source chip, freshness or "Estimated" mark (Puzzle 04, cfo.ai 02, Zeni) | In the gallery; used on Home |
| S2.6.3 | `FE` Trust line for Home: "Synced 06:10 · 1,284 rows matched · 22 checks passed · 3 need you" (Billow, Nova) [S9.6.2] | On Home with mock counts |
| S2.6.4 | `FE` Source chip and trace drawer: "QuickBooks · 14 rows" opens the rows behind a number, and each row carries a vendor mark (Digits 02; initials first, see S9.6.8) | Opens from every tile on the mock run |
| S2.6.5 | `FE` Insight card written as sentences: "You spent 3% ($2,348) less on operating expenses than last month", then the top 4 changes, each with its vendor or customer, plus the in-flight warning (Digits 04). The words are filled in from run facts; the screen does no maths [S8.8.4, S9.6.3] | On Home and Spending with mock facts |
| S2.6.6 | `FE` "Just landed": the last few payments in and out, with amount and source (Nume 05) [S9.6.4] | On Home with mock rows |
| S2.6.7 | `FE` Statement table: folding groups, a sparkline trend column, the open month in italics, a range picker and a compare picker (Nume 06; "feels like home") [S9.6.5] | The P&L on the mock run |
| S2.6.8 | `FE` Runway chart additions: a "3 months of runway" danger line, a cash-zero marker with its month, Base/Best/Worst labelled at the line ends, Custom dashed (Nume 03, cfo.ai 02) [S9.6.6] | On Home and Cash & runway |
| S2.6.9 | `FE` "AI and cloud spend" panel in Spending: OpenAI, Anthropic, AWS and similar vendors grouped, month over month (the teardown's bet 1, as a vendor view) [S8.8.6, S9.6.7] | On mock data |
| S2.6.10 | `FE` **Nova's answer card:** the steps taken (a short checklist), the answer, metric tiles inside the answer, "What you could do" (numbered, each with its figure), one offered next step that only reads, source chips, "Checked against N rows", a "how sure" chip (High/Medium/Low with the reason), "Show the math", "Send to my accountant" (Nume 04, Puzzle 02, cfo.ai 02, Fuelfinance 02) [S11.8] | Canned demo answers (S2.2.7) show every part |
| S2.6.11 | `FE` Nova's clarifying question: one multiple-choice question before a what-if it can't read clearly (Fuelfinance 02) [S11.8.3] | Shown in a canned conversation |
| S2.6.12 | `FE` Nova's empty state: a greeting, named skills (Runway check · What if… · Explain this number · What changed), 3 suggested questions, past chats grouped Today / Yesterday (Nume 02, Fuelfinance 01) [S11.8.5] | In the console and the full page |
| S2.6.13 | `FE` Nova's console header shows "Numbers as of …", and a floating "Ask Nova…" pill sits alongside ⌘K for people who don't use the keyboard (Zeni 05, Digits 02) | On every page |
| S2.6.14 | `FE` The ask-only line: "Nova reads your numbers. It never changes your books." in the console footer and on Connections (Puzzle 03) | Visible in both places |
| S2.6.15 | `FE` Decision Lab layout: a scenario card (a name and 3–4 changes vs Base), KPI tiles with "vs Base", Base/Best/Worst/Custom rows with values, the three-case chart with a Cash / Burn / Runway switch, the runway waterfall (cfo.ai 02, Nova) [S10.6.1] | On the mock run |
| S2.6.16 | `FE` Action card and list: priority pill, amount, why it matters, a suggested next step, one read-only button (Ask Nova · Send to my accountant · Mark reviewed); a "Good news" variant; the header "3 need you · 1,281 fine"; the top-bar count (Hey Finance 02, Fuelfinance 03, Billow) [S13.5] | Nova's Alerts page on mock items |
| S2.6.17 | `FE` Memory card: the decision, the reason, Nova's prediction, what happened; where it came from ("You told me" · "Nova found" · "You confirmed"); "That's wrong" and "Forget this" (Zeni 03–04) [S12.8.1] | Nova's Memory page on mock memories |
| S2.6.18 | `FE` **Track record panel:** "Runway calls within one month: 7 of 9", with each past call listed (StratiqAI's own edge; no competitor has it) [S8.8.1, S12.8.3] | On Memory, from a mock back-test |
| S2.6.19 | `FE` "Reading your books" counters for onboarding: invoices read, customers found, accounts mapped, months loaded, checks passed (Nume) [S4.6.1] | In the S2.3.1 onboarding spec |
| S2.6.20 | `FE` Morning-message preview at phone-notification size: one headline number, the runway date, one thing to watch, one button (Nume 07, Nova's Wake screen) [S13.5.4] | On Wake; the same layout feeds the email |
| S2.6.21 | `DOC` Component list: each piece, where the idea came from, and the honest-state rules | Written next to the screen specs in `docs/design/` |
| S2.6.22 | `FE` Hire input in the Decision Lab (L19): how many people, monthly cost each, start month, and the result line "With 2 engineers from March, your money lasts until …" beside "right now" (cfo.ai 02) [S10.6.5] | On the mock run |

### S2.7 · From the competitor study: the website's pieces (inside S2.4)

> Added 20 Nov 2026 on the same word from Arnav. The words for these sections come from [W1.4](W1-story-and-structure.md); the demo site and the page for AI assistants are in [W2.5](W2-build-the-new-site.md). Arnav directs each page's look (S2.1.8).

| ID | Block | Done when |
|---|---|---|
| S2.7.1 | `FE` **Live product on Home:** the real `packages/ui` components on the mock run, animated, not a screenshot (cfo.ai 02). Needs DEC-04 to land on "rebuild in code" (W1.2.1) | Renders on Home; the S2.5.2 page-speed budget is met |
| S2.7.2 | `FE` Chaptered demo: Connect → Your numbers → Ask Nova → Decide → Nova remembers. It plays by itself, any chapter can be clicked, it pauses on hover, it shows still frames under reduced motion, and small notes sit beside it (Zeni 02–03, Nume) | Works with the keyboard and with reduced motion |
| S2.7.3 | `FE` Three-way strip under the hero: Spreadsheets / QuickBooks / Nova (Hey Finance 01) | On Home |
| S2.7.4 | `FE` "Same answer, every time": one question run three times, with the same figure each time (Concourse 02) | On How it works |
| S2.7.5 | `FE` "Nova is not ChatGPT": two columns (Fuelfinance; cfo.ai 05) | On How it works or the FAQ |
| S2.7.6 | `FE` The problem as a story: a founder's QuickBooks P&L, then one Nova sentence that explains it (cfo.ai 03–04) | On Home |
| S2.7.7 | `FE` Early-access field inside the hero, with three reassurances under it (Zeni 01), using the W2.2 form | A lead reaches the admin console (S2.4.2) |
| S2.7.8 | `FE` The read-only promise beside the QuickBooks and Stripe logos; the Security page laid out in Nume's format (Puzzle 03, Nume) | On Home and Security |
| S2.7.9 | `FE` An announcement bar for launches (Puzzle 01, Digits) | Can be switched on and off |

### S2.8 · From the competitor study: placeholders for what arrives later

> **Added 21 Nov 2026, on Arnav's word:** "the features too, even if it is a placeholder" and "Yes, add all 7 (Recommended)". Each piece takes its place on screen now, marked "Arrives later" where it doesn't work yet; nothing pretends to work, and the website never claims these (E19). Source: [`../research/stratiqai-competitor-analysis.md`](../research/stratiqai-competitor-analysis.md), Parts 2, 3 and 5. How each looks is Arnav's call (E03).

| ID | Block | Done when |
|---|---|---|
| S2.8.1 | `FE` Home's one sentence, "Your money lasts until January 2028", above the four "feels like home" tiles: Cash today, Net Cash Burn, MRR, Current runway (Part 2 §2, Zeni) [S9] | On Home with the mock run |
| S2.8.2 | `FE` Decision Lab asks "Why are you considering this?" when a what-if is saved; the reason is shown as feeding Memory (Part 2 §4) [S10] | In the Decision Lab, marked "Arrives later" for saving |
| S2.8.3 | `FE` Board Report: plan vs actual in founder words ("We said $165K; we spent $178K"), paper-only, from the mock run; "Share link" and "Data room" shown as later (Part 2 §7) [S9; sharing after V1] | The report renders from the mock run |
| S2.8.4 | `FE` Connections: QuickBooks and Stripe with "Read-only" under each; bank feeds, Xero, payroll, Slack and "Use Nova from your own Claude or ChatGPT" shown as later (Part 5) [after V1] | On Connections |
| S2.8.5 | `FE` Nova's "Do" requests ("draft the reminder") as drafts only, under "Nova never changes your books" (Part 3, bet 6) [after V1] | In a canned conversation |
| S2.8.6 | `FE` Cash Forecast shows the V1 engine's 24 months, monthly; Nova's 13-week view is shown as later (Part 5, clash 4) [S9] | On Cash Forecast with the mock run |
| S2.8.7 | `FE` Nova's voice as in the demo: the ElevenLabs voice through a server route that keeps the key on the server, on by default with a remembered mute (Arnav, 21 Nov 2026: "On by default, with mute (Recommended)"); the browser's own voice when no key is set (Part 5, clash 3) | Nova speaks its briefings; mute works and is remembered |

---

## The walk: briefing, Arnav's words, what was done

> Since 21 Nov 2026 each sprint has one file, this page (Arnav: "There will be one MD per sprint. S02 is the main MD, and the same goes for later-on sprints."). This section was `briefings/S2.md` until then; the old file is kept in [`../archive/briefings-2026-11-21/`](../archive/briefings-2026-11-21/).

Written 20 Nov 2026, from S2's page, `09`, the S0 and S1 briefings, the repo (`main` at `601cd77`, clean), GitHub's issue list, and the Nova folder (`..\stratiqai-frontend\`).

### In one line

S2 turns **your Nova frontend into the real app's frontend**, one piece at a time, with you deciding how every piece looks before anything is built. It has **not started**. Nothing is built until you say "go", and nothing old is deleted.

### What this sprint will do (simple words)

Today there are two frontends that don't know about each other:
- **Nova** (`..\stratiqai-frontend\`): the one you built for the YC demo. It looks the way you want, but it is a demo. It runs on its own, and it works out its own numbers from a made-up company inside the browser.
- **The real app** (`stratiqai-v1`): it has sign-in, the database, the admin console and the website, but its look was designed without you during the overnight run, and you didn't like it.

S2 joins them. **Nova's look and screens move into the real app**, and you shape each one on the way in. At the end:
1. Nova's screens run inside the real app, signed in, on **practice numbers that have the exact shape of the engine's future output** (a "mock run"). The screens never do maths; in S9 the mock is swapped for real numbers.
2. Every piece that exists today has your decision written down: keep, change, replace with Nova, or retire.
3. Nova's look (colours, type, motion, the mascot) lives in the shared building blocks (`packages/ui`) and the `/design` page shows it.
4. The website matches the new look and your direction.
5. You say "the frontend is mine". Then 2–3 founders try the first-look test: can they find cash, runway and MRR in under 10 seconds?

**Since 20 Nov it also carries the competitor study:** 22 app pieces (S2.6, e.g. honest "as of" labels, the metric tile, the trust line, Nova's answer card, the hire input) and 9 website pieces (S2.7, e.g. the live product on Home, the chaptered demo). The study says *what* to build; **how each one looks is still yours.**

### What exists today (S2.0, and where to see it)

| Piece | Where | How you'll see it |
|---|---|---|
| **Nova** (the base) | `..\stratiqai-frontend\`: Wake, Boot, Command Center, Decision Lab, Health Check, Cash Forecast, Alerts, Memory, Connections, Board Report; Nova's 3D core, mascot, companion, console, voice | Running at `localhost:5173` (its own dev server; the folder is not edited) |
| The YC demo video | `..\yc-video\out\stratiqai-yc-demo.mp4` | Open the file |
| The website | `stratiqai-v1\apps\web` | `localhost:3001` (already running) |
| The app's current look and components | `packages/ui`; gallery at `/design` | `localhost:3000/design` |
| Draft screen specs, principles, rooms, vocabulary | `docs/design/` | Read in the repo |
| The clickable prototype | branch `parked/s2-6-prototype` | Needs a checkout in a separate folder to run; on your word |
| Admin console | `apps/app` → `/admin` | `localhost:3000/admin`, signed in |
| Sign-in and set-password screens | `apps/app` | `localhost:3000/sign-in` |
| The Stripe familiarity study | `docs/design/familiarity/` | Read in the repo |
| cfo.ai ideas | `docs/website/reference-cfo-ai.md` | Read in the repo |

### How it works (simple words, no jargon; the technical name in brackets)

- **You look, you say, it's built, you look again.** For every piece: I show it running, you say what you want, I write your words down (in `docs/design/direction.md`), then I build exactly that and show it again. I never pick a look on my own (lesson E03).
- **Nova is copied in, not moved.** A read-only copy of Nova's source goes into the repo (`reference/nova/`) so every session can read it. Your original folder is never touched.
- **The look goes into one shared box** (`packages/ui`): colours and fonts (tokens), Paper and Graphite modes, motion, the base pieces, the charts, the mascot and the 3D core. The app and the website both take their look from there.
- **The 3D parts load only where they're used**, so pages stay fast.
- **Nova's maths is left behind.** Nova's demo computes numbers in the browser (`src/engine`) from a sample company (`src/data`). That is not ported (lesson E18). Instead there is **one practice "saved run"** with the same shape the real engine will save in S8. Every screen reads only from it, and a check fails the build if a screen tries to calculate.
- **Nova's chat is UI only in S2.** Its answers are canned and marked "demo". Real grounded answers arrive in S11, real memory in S12.
- **Some translation is needed.** Nova is a Vite + React Router app on Tailwind 3; the real app is Next.js 16 on Tailwind 4. The port carries the look over exactly; the plumbing underneath changes.
- **Old work is archived, never deleted.** Anything you replace moves to an `archive/*` branch or folder, on your word, piece by piece.

### Which chunks, in which order (my suggestion; the order is yours)

| Step | Chunks | What happens | Waits for |
|---|---|---|---|
| 0 | Housekeeping | Refresh the repo's plan copy and `PROGRESS.md`; decide the research folder and the old S2 issues | Done 21 Nov, on your answers |
| 1 | **S2.0** | I show each existing piece running, Nova first | Your direction |
| 2 | **S2.1.1–S2.1.5** | You direct Nova as a whole, its look and mascot, each screen, the companion, the sidebar | Your words, written down |
| 3 | **S2.2.1, S2.2.6** | The Nova snapshot in the repo; the practice saved run (mock run) | "go" |
| 4 | **S2.2.2–S2.2.5** | Port the look, the mascot and core, the shell, then each screen you kept | "go", piece by piece; you look at each |
| 5 | **S2.6** | The 22 competitor-study pieces, built on the mock run, each looked at by you | Your direction, then "go" |
| 6 | **S2.2.7** | Nova's companion and console (canned answers) | "go" |
| 7 | **S2.1.6–S2.1.7, S2.3** | Onboarding and the admin console in the new look | Your direction, then "go" |
| 8 | **S2.1.8, S2.4, S2.7** | The website, page by page, plus its 9 study pieces | Your direction, page by page |
| 9 | **S2.1.9** | What happens to everything you didn't keep (archived) | Your words |
| 10 | **S2.5** | Checks: accessibility, reduced motion, page speed, the first-look test with 2–3 founders | "go" |

S2 is the biggest sprint in the plan (55 blocks). It runs at your pace.

### Flaws and loose ends (each with a recommended fix)

| # | Loose end | Recommended fix |
|---|---|---|
| H1 | The repo's `PROGRESS.md` and its plan copy (`docs/plan/`) don't show S1's close or the 20 Nov competitor-study mapping | Refresh the copy with `pnpm docs:mirror-plan`, update `PROGRESS.md`, then dry-run the issue script (lesson E20). One small pull request |
| H2 | The new S2 chunks (and S4, S8–S14, W1, W2) link to `../research/…`, which the mirror doesn't copy, so those links break inside the repo. **The mirror copies only Markdown**, so even if `research` is added, the 35 screenshots would not come across unless the script is changed. And anything committed stays in the repo's history for good (rewriting history is forbidden, lesson E13) | **Copy the two research pages (Markdown only)** and add a note that the screenshots stay on your laptop. The links work; no competitor images enter the repo. (Your call, question 2) |
| H3 | The old S2 (29 GitHub issues, #66–#96: 15 open, 14 closed) used the same IDs. **18 of the new 55 block IDs collide** (S2.1.1–3, S2.2.1–4, S2.3.1–2, S2.4.1–2, S2.5.1–4, S2.6.1–3). The issue script skips any ID that already has an issue, open or closed, so those new blocks would get no issue | **Close the 15 open ones with a note "replaced by the 20 Nov rewrite", and prefix all 29 titles with "(old)"**, so their history stays and the script creates fresh S2 issues. (Your call, question 3) |
| H4 | The mock run (S2.2.6) must have "the engine's output shape", but the engine's saved run is designed in S8.4, which isn't built | The mock run's shape is written down as a short contract in `docs/engine/` when S2.2.6 is built; S8.4 must honour it or change it on purpose. I'll explain this again at S2.2.6 |
| H5 | The prototype on `parked/s2-6-prototype` can't be shown without checking out another branch | Show it from a separate folder (a git worktree) only if you want to see it; `main` isn't touched |

H1–H3 were settled by Arnav on 21 Nov (see "Arnav's words"). H4 and H5 come back when their chunk does.

### Tools for S2: the skills used for the look (Arnav, 21 Nov)

Arnav asked for every Claude skill on this laptop to be listed (1,258 of them, in `..\..\claude-skills-list.md`, beside this folder) and for the best ones for a beautiful frontend that doesn't look like AI slop. **Hallmark is always used** (his word). These guide *how* a piece is built; **what it looks like is still Arnav's call** (E03), and Nova's own design system is the starting point.

| Skill | What it's for in S2 |
|---|---|
| `hallmark` | **Always on.** Its "floor" (tokens only, no `transition: all`, focus states, reduced motion, no invented numbers, no purple gradients or cards inside cards, no AI-default patterns) plus its `sloplint` check on every page. `hallmark audit` on each existing piece in S2.0/S2.1; `hallmark redesign` only on a piece Arnav sends to it. Nova's design system is the locked base, so Hallmark checks the build but never replaces Nova's look |
| `frontend-design` | Distinctive, high-craft components and screens (S2.2, S2.6) |
| `ui-ux-pro-max` | Layout, type pairing and chart guidance when Arnav asks for options |
| `baseline-ui`, `ui-skills` | Guard rails while building: animation timings, type scale, layout mistakes |
| `tailwind-design-system` | Moving Nova's tokens into `packages/ui` on Tailwind 4 (S2.2.2) |
| `dataviz` (plugin), `kpi-dashboard-design` | Charts and metric tiles: runway chart, sparklines, statement table (S2.2.2, S2.6) |
| `threejs-skills`, `3d-web-experience` | Porting Nova's 3D core and mascot without slowing pages (S2.2.3) |
| `design-spells` | Small, careful touches of motion, only where Arnav wants them |
| `react-best-practices`, `nextjs-best-practices` | The Vite → Next.js 16 port, fast and correct (S2.2.4–S2.2.5) |
| `fixing-accessibility`, `wcag-audit-patterns`, `fixing-motion-performance` | S2.5.1 and S2.5.2 checks, and along the way |
| `web-design-guidelines`, `ui-visual-validator` | A review of each finished piece before Arnav sees it |

**Where Hallmark and the plan clash, Arnav decides.** Two known ones: Hallmark bans text joined by middle dots, which the S2.6.3 trust line uses ("Synced 06:10 · 1,284 rows matched · …"); and it bans small tracked-capital labels, which Nova's Console style may use. Each is raised when its piece comes up.

**Reviews use the strongest model available** (Arnav: "use the best models you can"). Review subagents only read and report (repo rule 8).

### What Arnav needs to decide or provide

**Piece by piece (S2.1):** your direction on Nova as a whole and L9 "feels like home" (S2.1.1), the look and mascot (S2.1.2), each Nova screen (S2.1.3), the companion and whether Nova speaks in V1 (S2.1.4), the sidebar (S2.1.5), onboarding (S2.1.6), the admin console (S2.1.7), each website page (S2.1.8), and what happens to the pieces you don't keep (S2.1.9).

**To provide:** nothing new. S2 needs no accounts or keys. The first-look test (S2.5.3) needs 2–3 founders, near the end.

### Recommended next step

S2.0: I open Nova at `localhost:5173` and walk you through it screen by screen, and wait for your direction.

### Arnav's words (filled in during the talk)

**20–21 Nov 2026, at S2's start:**
- On the first housekeeping questions: "Ask me these questions in a little simpler way, like I am not able to understand what you are asking." (Lesson E21; saved in Claude's memory.)
- On a separate notebook file: "why do you need S2, like a separate, or S1.md, like a separate, if S02 has everything? There will be one MD per sprint. S02 is the main MD, and the same goes for later-on sprints. So this also solves the fourth question, and if it is a conflict then mark them all and close them."
- Move S0's and S1's notebooks into their pages too? **"Yes, move them in (Recommended)"**
- Update the plan copy stored with the code? **"Yes, update it (Recommended)"**
- The competitor study in the repo: **"Just the written pages (Recommended)"**
- "before starting anything for S2, tell me in brief: what does this S2 sprint win deliver us? And update this in memory: before asking any question or before anything, brief me up on what the sprint's goal is and what it will deliver us." (Written into `08`; saved in Claude's memory.)
- "Do the housekeeping. … list every skill I have … find which skills are best for making a beautiful frontend and which do not look like an AI Slop. … definitely use the hallmark skill for no AI slop … Use the scales, use the best models you can … Just follow the plan which we have made: the references, the Nova thing, and each and everything. Take the best ideas from the references, from the different competitors, and all the things which we have done." (See "Tools for S2" above.)

**21 Nov 2026, after seeing Nova running (S2.0), his direction for S2.1.1:**
> "Okay, this is nice. I know what Nova we have made, and for the skills, it's fine. Use the skills. Use the dashboard which we have made as the base as of now. What I want is, as we have mentioned in the plan also, you will use the reference and the flow which we have found from the analysis of the 30 companies, the features too, even if it is a placeholder. Your guide, or your references, or your help from where you take will be: the skills which you have mapped to each of the tasks; the reference base of the Nova which we have; the whole analysis we did of the 30 companies."

What this settles (S2.1.1), in plain words:
- **Nova stays the base, as it is today.** Its look, screens and flow are ported as they are; Arnav redirects any piece later when he sees it running.
- **Three guides for every piece:** the skills table above (Hallmark always), Nova's own source and design system ("Console"), and the 30-company study (`../research/stratiqai-competitor-analysis.md` and `../research/competitor-screens/README.md`).
- **The study's features go in, even as placeholders.** The S2.6 and S2.7 pieces are built on the mock run. Features whose data or engine arrive later still get their place on screen now, clearly marked, so the app shows the whole journey. The extra ones not yet in S2.6 are proposed below as S2.8, waiting for Arnav's OK (the plan part of this page changes only with his OK).

**S2.8 · Placeholders from the study:** proposed here, then added to the plan above (as S2.8.1–S2.8.7) on Arnav's answer below.

**21 Nov 2026, answered as multiple choice:**
- Add the 7 extra study features as marked placeholders? **"Yes, add all 7 (Recommended)"**
- Start the first build step (Nova's copy in the code, and the practice numbers)? **"go (Recommended)"**
- Where should the building happen? **"Right here"** (not a fresh session; noted against lesson E06, his call)

**The next chunk to build (on "go"): S2.2.1 and S2.2.6, the two foundations.**
1. **S2.2.1 · Nova's copy inside the repo.** A read-only snapshot of Nova's source in `reference/nova/`, so every session can read it. Your Nova folder is not touched.
2. **S2.2.6 · The practice "saved run".** One file of practice-company numbers in the exact shape the engine will save (S8.4), written down as a short contract in `docs/engine/`. Screens read only from it; a check fails the build if a screen calculates. In S9 it's swapped for real runs.
Then S2.2.2 (Nova's look into `packages/ui`, shown in `/design`) and onwards, one piece at a time, each shown running before the next.

**21 Nov 2026, the whole sprint:**
> "now I guess you have all the answers for completing Sprint 2, which is making the whole frontend. of each and every page main website page on loading page and demo complete the whole of Sprint 2, and then come back to me and give me a brief on what you have done. … Ask me any question you think is neccessary for sprint 2 and then complete the whole sprint 2 in one go also do it in pieces and small chunks one thing at a time and ping me whenever you need me in the flow"

This is the "go" for the whole of S2 (08, rule 5): chunk by chunk, each merged on green CI, pinging Arnav when he's needed. His answers to the questions before it (multiple choice):
- The app's side menu (S2.1.5): **"Nova's + Revenue, Spending (Recommended)"**: Command Center, Cash Forecast, Health Check, Decision Lab, Alerts, Memory, Connections, Board Report, plus Revenue and Spending.
- Nova's face (S2.1.2): **"The blue orb"** (the AI orb he rebuilt for the YC demo, `..\ai-orb\`), not the gold mascot.
- Light or dark (S2.1.2): **"Both, start light (Recommended)"**: Paper first, Graphite one click away.
- The intro screens, Wake and Boot (S2.1.3): **"First sign-in + website (Recommended)"**.
- The website (S2.1.8): **"Redo every page in Nova (Recommended)"**, prices hidden until DEC-16.
- The admin pages (S2.1.7): **"Nova's look, kept simple (Recommended)"**.
- Old pieces not kept (S2.1.9): **"Archive, delete nothing (Recommended)"**.
- The founder test (S2.5.3): "Leave the founder test for now. I have a skill which we can use for the founder test. Also, just give me some manual tests so that I can test Sprint 2 by myself." → S2.5.3 waits; a manual test list for Arnav is written at the end of the sprint.

**21 Nov 2026, mid-build:** "Is the task which I handeled to you is very big you caant do it in one go so tell me i am there I can review small small portions and then can tell go whenever you need between sprints". From here S2 runs in small portions: each portion is shown to Arnav, and the next starts on his "go". Asked "Shall we switch to small portions, starting with your review of the practice tour?": **"Yes, small portions"**.

**The portions left (21 Nov):** P1 your review of the practice tour → P2 finish sign-in and admin, plus onboarding with the "reading your books" counters (S2.3, S2.6.19) → P3 Wake and Boot after the first sign-in (S2.6.20) → P4 the website, page by page, with the live product and the chaptered demo (S2.4, S2.7) → P5 the archive (S2.1.9) → P6 the checks and Arnav's manual test list (S2.5).

**21 Nov 2026, after the portion list:** "open localhost:3000/sign-in and where did my eleven lab went fix that". Asked as multiple choice:
- Nova's ElevenLabs voice on by default? **"On by default, with mute (Recommended)"** (S2.8.7 rewritten to match, with his OK).
- The key: "I will add the Key and ID now, but I think I have added it before in the local ENv. Also, one more thing: in the sign-in, local is 3000/signin. There's just a blue orb. It is not Nova, the 3D Next.js feature which we built." → No ElevenLabs key was found in any env file on the laptop (names checked, never values). The sign-in page now shows Nova's 3D orb.

**21 Nov 2026, Nova's voice:** "So where did all the emotions go, like the excitement and all those things? Everything was written in the Nova voice, which was earlier, in the StratiqAI demo video. All those things are kept locally. Why aren't we using that?" Asked as multiple choice: **"Recordings + rewrite in demo style (Recommended)"** and **"No, you match them (Recommended)"**. After three recordings: "No, I said the demo clip voice is the liveliest, and it is the most attractive. None of the things you gave me match the demo clip as of now." ElevenLabs' history showed the demo clips were made with eleven_v4 at stability 0.5; after hearing it: **"4: eleven_v4, like demo (Recommended)"**. So: his four number-free demo recordings play word for word, every other line is written in the demo's warm style and spoken with eleven_v4 at stability 0.5. Asked how Nova sounds in the tour: **"Sounds right"**. Asked "Anything else to change in the tour, or go to P2?": **"go, P2"** (P1 closed with no further changes).

### Done after "go" (filled in while building)

**Housekeeping (21 Nov):**
- One file per sprint: the notebooks for S0, S1 and S2 moved into the end of their sprint pages; the old files are in `../archive/briefings-2026-11-21/`. `08`, `09`, the README and the lessons updated to match.
- Every Claude skill listed in `..\..\claude-skills-list.md`; the S2 short list is above.
- The repo side, branch `s2-0-housekeeping`, PR [#391](https://github.com/ARNAV2684/StratiqAI/pull/391): the mirror copies the research pages (Markdown only, with the screenshots note) and no longer looks for `briefings/`; the plan copy refreshed (47 files); `CLAUDE.md`, `PROGRESS.md`, `CHANGELOG.md`, the docs index and ADR-0036 match. Local checks all passed. The issue script's dry run for all 20 sprints shows the walk sections add no blocks (lesson E20). **Merged 21 Nov** with a merge commit (`dc3ee4d`) after CI passed; branch deleted.
- The 29 old S2 issues (#66–#96) are titled "(old) …", each with a comment quoting Arnav; the 15 open ones are closed. The S2 dry run now says 55 blocks, 55 to create, 0 clashes.

**S2.0 (21 Nov):** Nova started at `localhost:5173` (Wake screen first). Arnav gave his S2.1.1 direction (above), written in the repo's `docs/design/direction.md`.

**S2.2.1 and S2.2.6, the two foundations (21 Nov, on "go"), branch `s2-2-foundations-v2`, PR [#393](https://github.com/ARNAV2684/StratiqAI/pull/393)** (it replaces #392: CI's secret scanner flagged a harmless fingerprint named with the word "key"; nothing secret leaked; the flagged branch is deleted; lesson E22):
- **S2.2.1 · Nova in the repo, read-only:** `reference/nova/` holds Nova's code and written docs (70 files, about 0.5 MB) and a manifest. `pnpm reference:nova` refreshes it from your folder, which is only read. Left out: installed packages, build output, the demo video, the voice recordings, and the docs' images and mascot files (they stay in your folder).
- **S2.2.6 · The practice saved run:** `packages/mock-run` holds the practice company's numbers (Fernhollow Software, as of 19 Nov 2026). They are the answer key, row for row (2,162 rows), so they're the right numbers for the practice company, not made up. They're in the exact shape the engine will save; the shape is written down in `docs/engine/saved-run-contract.md`, which S8.4 must follow. A test fails if the practice run ever drifts from the answer key.
- **"Screens never calculate" is now a robot check** (the import walls, rule 4): nothing may import Nova's copy, no screen may import the engine, and code that reads the run may not add up or do maths on its values.
- The repo's plan copy now has S2.8; the S2 issue dry run reads 62 blocks with no clashes.
- Local checks all passed.

**P2 (21 Nov, on "go, P2"), branch `s2-3-auth-admin`:** sign-in, password pages, health and no-access in Nova's look with the 3D orb; the admin console in Nova's look, kept simple; onboarding's eight steps as a practice preview at `/design/onboarding` with the "reading your books" counters (S2.3.1, S2.6.19); Nova's voice (S2.8.7: Arnav's recordings, the demo's warm style, eleven_v4); the dev server's reload loop fixed (lesson E24). Browser tests and the accessibility check pass on every step and signed-out page. Then, after Arnav looked: "localhost:3000/admin/sign-in this does not have our orb add it localhost:3000/design/onboarding also in this add" → Nova's 3D orb now sits above the admin sign-in and at the top of the onboarding preview (it speaks on the Welcome step). Then: "no theme switch option in all 3" → the light/dark switch sits in the top-right corner of the sign-in pages, the admin sign-in and the onboarding preview; each passes the accessibility check in both looks.

**P3 (21 Nov, on "go, P3"), branch `s2-p3-intro`:** Nova's Wake and Boot ported on the practice run. Wake is the phone with Nova's morning message: the books synced, "Your money lasts until …", the one thing that needs you, and one button (S2.6.20); the app icon is the blue orb. Boot reads the books step by step (QuickBooks, Stripe, bank balance, checks, memory; the demo's payroll step is dropped because V1 doesn't read payroll), then "Good morning! I'm Nova, your AI CFO." Shown once after a founder's first sign-in on a browser (a cookie remembers it; S4 can move it to the profile), with Skip and the light/dark switch. Practice versions without sign-in: `/design/intro/welcome` and `/design/intro/boot`. The accessibility check found that the demo's notification had a spoken label that didn't match its text; it now reads its own text. Then, on the phone's notification icon: "in this change it to nova" → the icon is now Nova's 3D orb on a small app-icon tile. Then: "in the welcome wake part, remove 'watch, no, read the books.' Just put 'open today's briefing,' and then the boot should come. After booting, directly it should go to the command line. Booting would be kind of like a loading page." → Wake has one button, "Open today's briefing", which opens Boot. Boot is now a loading screen ("Nova is reading your books"): once the five steps are read, Nova says good morning and the Command Center opens by itself. The "Start my briefing" button is gone; Skip stays. Arnav on the new flow (21 Nov): "Looks right".

**P4 (21 Nov), branch `s2-p4-website`:** started on "go only if and after p2 AND P3 passes", then "start p4 and check p3 in between". P2 and P3 passed CI and are merged into main (#396, #397). The website's foundation is Nova's look: the theme, fonts and Paper/Graphite switch on every page, a header with the announcement bar (S2.7.9) and Sign in. **Home redone first:** positioning A ("The AI CFO for founders who don't speak finance"), early access in the hero with three reassurances (S2.7.7), the read-only promise beside QuickBooks and Stripe (S2.7.8), the problem as a story (QuickBooks' P&L, then Nova's sentence; S2.7.6), the three-way strip (S2.7.3), the live product (S2.7.1) and the chaptered demo (S2.7.2), all on the practice run. The other pages already sit in Nova's colours and type; each is redone in turn after Home. Page speed (S2.5.2): every page fits 300 KB except Home, whose 3D orb is about 237 KB on its own. Arnav: "keep the separate allowance for whenever it is needed, and, in the separate allowance, raise the limit to 500 KB whenever it is needed. 500 KB is not the cap. … UI should not sacrifice because of the latency or the slower thing. Just make it first, then maybe we'll figure out the website speed. Preferable would be under 300 KB, but if it is needed on that specific page, make a specific special alliance [allowance] for it." → 300 KB stays the default; Home has its own 500 KB allowance (`docs/website/seo.md`, `e2e/web-pages.spec.ts`). Waiting: Arnav's direction on Home.

**P4 · Clips and moving drawings: where they go (21 Nov, proposal only, nothing built).** Arnav, looking at the Product page's "What is inside" list: "we can add the live video, like short, short snippets of our demo app, to this homepage … in the product section or on our homepage somewhere. Don't implement anything. First, decide where we can add all these things. … cfo.ai has a beautiful SVG. We can use these demo videos or SVGs and things like this, which can make our website look more interactive and more live."

Three kinds of "live", each where it fits best:
- **Live product (real HTML):** the app's own pieces on the practice run. Always current, no file to re-record. Already on Home. This is what cfo.ai's hero is (HTML, SVG and canvas, not a video).
- **Short clips (silent video loops, 4–8 seconds):** recorded from the practice tour (`/design/app/*`), so they show only the practice company and only what V1 does (E19). Each under about 1 MB, with a still frame shown first. They play when on screen, pause when off it, and show only the still under reduced motion. A clip is video, not JavaScript, so it sits outside the per-page JavaScript allowance and loads only when scrolled to. Not cut from the YC video: it shows the demo's in-browser maths and a payroll step V1 doesn't have (E18, E19).
- **Moving drawings (animated SVG):** small diagrams drawn in code (about 5–15 KB each), in Nova's colours, so they work in light and dark. Used where an idea needs explaining, not a screen.

| Page and section | What goes there | Kind | Idea from |
|---|---|---|---|
| Home · hero | Nova's 3D orb and its morning message (as now) | Live | Nova Wake, cfo.ai 01 |
| Home · problem story | The P&L rows fold away into Nova's one sentence as you scroll | Drawing | cfo.ai 03–04 (the spreadsheet that flips to formulas) |
| Home · live product | The Command Center with the case switch (as now) | Live | cfo.ai 02, Nume 05 |
| Home · five-step demo | Each step shows a clip: connecting and reading the books, the Command Center, asking Nova, the hire what-if, a memory | Clips (5) | Zeni 02, Nume tabs |
| **Product · "What is inside"** (the list in Arnav's screenshot) | Each of the 7 rooms becomes a row with its own clip, alternating sides: Cash & runway (switching Worst/Base/Best), Revenue (the MRR change and who moved it), Spending (the P&L folding open), Scenarios (the hire waterfall), Ask (Nova answering, steps then sources), Action required (an item dismissed with a reason), Connections (Refresh now) | Clips (7) | Nume, Zeni 03, Digits 03 |
| How it works · the four steps | One drawing per step: QuickBooks and Stripe lines flowing into Nova behind a read-only lock; rows → checks → saved run; a question → answer with its sources; the morning email landing on a phone | Drawings (4) | cfo.ai, Puzzle 03 |
| How it works · "Same answer, every time" (S2.7.4) | One question run three times, the same figure ticking in each time | Drawing | Concourse 02 |
| How it works · "Nova is not ChatGPT" (S2.7.5) | Two columns; on the left a generic chat guessing, on the right Nova's steps and source chips | Drawing | Fuelfinance, cfo.ai 05 |
| Security · read-only and kept apart | A lock on the two connections; each company's data in its own sealed box; the audit log writing lines | Drawing | Puzzle 03, Nume |
| Pricing, About, Blog, Early access | Nothing moving (prices stay hidden; reading pages stay quiet). Early access keeps a small orb | — | — |

**How the clips get made:** a recording script opens the practice tour in a browser, plays one short action per clip at a fixed size, saves it, trims it to a loop and makes the still frame. Re-running it re-records every clip, so a screen change never leaves an old clip behind. The 12 clips come to about 8–12 MB in all, loaded one by one as they come into view.

**Arnav decides:** which place gets clips first, and whether Home's five steps use clips or keep the live pieces.

Arnav's answers (21 Nov): clips first on **"Product page (Recommended)"**; Home's five steps **"Keep the live pieces (Recommended)"**; drawings: **all four** ("How it works steps", "Same answer, Nova vs ChatGPT", "Home problem story", "Security"). Not built yet: waits for "go".

**Built on "Go" (21 Nov):**
- **Seven product clips** on the Product page, one per room (Cash Forecast, Revenue, Spending, Decision Lab, Ask Nova, Action required, Connections), each 4–9 seconds and 80–270 KB, recorded from the practice tour by `scripts/web-clips/record.mjs`. Re-run it after a screen changes. Each clip shows its still first, plays when on screen, pauses off it, has a pause button, and shows only the still under reduced motion.
- **Moving drawings**, in Nova's colours, that animate once when scrolled to: How it works gets one drawing per step (books flowing in behind a read-only lock; rows → checks → saved numbers; a question → Nova's answer with its sources; the morning email on a phone), plus "Same answer, every time" and "Nova is not ChatGPT". Security gets read-only by design and kept apart, with the audit log. Home's problem story now lights up the P&L rows and draws them into Nova's sentence.
- **Onboarding's last step** now opens Wake ("Open today's briefing"), so the practice flow runs onboarding → Wake → Boot → Command Center, as Arnav described it for his demo to Anshuman.
- The Product page's "Not in version 1" list now says a simple hire is in (L19).
- All website tests pass (99), the speed budget passes on the production build (15 pages), and the app tour passes.
- The website listed "Voice" under "Not in version 1", and the master plan's README §14 said the same, but Nova speaks in the app since S2.8.7. Arnav: **"Yes, remove it"** (21 Nov). Now the Product page says "A mobile app." The plan's not-in-V1 list and the website docs (message, claims audit, wireframes) say "a phone line" instead of "voice", and DEC-15 notes that voice is decided.

**P4 finished (21 Nov, on "ok then finish p4 and start p5"; P5 and P6 were already done):** the remaining pages are redone in Nova's look. Pricing has plan cards (the Design Partner plan outlined, prices still hidden), "Every plan includes" as a two-column check list, and the questions under hairlines. About's three promises are cards. The Blog is a grid of post cards. Early access has check-marked reassurances and the form in a Nova panel. The legal pages use Nova's reading text, and the 404 page and the page tops and closing band on every page are in Nova's look. The flat blue disc was left out (Arnav wants the 3D Nova, and the 3D orb would cost each of these pages about 237 KB). CI had failed both pull requests on layout shift on the legal pages: the fonts now load through `next/font`, with a size-matched stand-in (shift 0.000; lesson E26). Website tests 125 passed; speed budget 30 of 30 on the production build.

**P5 and P6 (21 Nov, on "start p5 and p6 together"), branch `s2-p5-p6-archive-checks` (stacked on P4):**
- **P5 · the archive (S2.1.9), nothing deleted** (Arnav: "Archive, delete nothing (Recommended)"). Two archive branches on GitHub: `archive/s2-old-look` (main as it was, with every earlier piece) and `archive/s2-6-prototype` (the overnight prototype; `parked/s2-6-prototype` is kept too). The drafts Nova replaced (nine screen specs, the earlier design system, the sidebar map, the vision template) moved to `docs/design/archive/2026-11-21/`, with an index of every earlier piece, where it lives and what still uses it. Links follow; no link broke. The earlier components stay in place while something still uses them (the social image, the not-yet-redone website pages' colours, the earlier gallery and rooms).
- **P6 · the checks (S2.5):** every app screen, Wake, onboarding, both sign-ins and every website page pass the automated accessibility check in Graphite (dark) as well as Paper (light); reduced motion is checked (Home's demo waits, the clips don't play by themselves; Nova's orb already calms under it). The speed budget passed in P4. The Product page's last section was redone in Nova's look on the practice figures, because the old cards failed contrast in the dark look and showed made-up numbers. The founder test (S2.5.3) waits for Arnav's own skill, as he asked. The specs still current (onboarding, Settings, admin) are not marked frozen yet: Settings and admin get their Nova screens later.

#### Arnav's manual test list (P6)

Run the app (`pnpm dev` in `stratiqai-v1`). Tick each one; anything that looks wrong, tell Claude.

**Website, `localhost:3001`**
- [ ] Home: the 3D orb moves and the morning message shows "Your money lasts until November 2027"
- [ ] Type an email in the hero box, press Get early access → the early-access page opens with that email filled in
- [ ] Scroll to the problem story: the table rows light up, lines run into Nova's sentence
- [ ] Live product: click Worst / Base / Best → the months and the month change (9, 13, 24+)
- [ ] Five-step demo: it moves on by itself; pointing at it pauses it; clicking a step opens it; the arrow keys move between steps
- [ ] The moon icon in the header → the whole site turns dark; reload → it stays dark; the sun icon brings it back
- [ ] `/product`: each clip plays when you scroll to it and pauses when you scroll away; its pause button works
- [ ] `/how-it-works`: the four drawings animate once; "Same answer" shows the same figure three times; "Nova is not ChatGPT" has two columns
- [ ] `/security`: the read-only drawing ("No writing back. No moving money."), the three locked boxes, the audit log
- [ ] Phone width (Chrome DevTools, 375 px): no sideways scrolling; the Menu button opens the links
- [ ] The announcement bar's link goes to the early-access page

**Practice flow, `localhost:3000`**
- [ ] `/design/onboarding`: Continue through all 8 steps; the last button, Open today's briefing, opens Wake
- [ ] Wake: the phone notification lands; Open today's briefing → Boot; Skip → the Command Center
- [ ] Boot: the five steps tick, then the Command Center opens by itself (no button to press)
- [ ] Command Center: Nova speaks its briefing (sound on); the speaker icon mutes it, and the mute is remembered after a reload
- [ ] Ctrl K, ask "Can we afford two engineers?" → an answer with sources and "Demo answer"
- [ ] Every menu page opens: Decision Lab (the hire buttons change the answer), Health Check, Cash Forecast, Revenue, Spending, Alerts (Mark reviewed), Memory, Connections, Board Report
- [ ] The dark look on the app pages, and the light/dark switch on sign-in, admin sign-in and onboarding

**Accessibility, by hand**
- [ ] Windows Settings → Accessibility → Visual effects → Animation effects **off**: Home's demo stops moving, the clips show a still with a Play button, Boot goes straight to the Command Center
- [ ] Tab through Home with the keyboard only: every link and button gets a visible outline, in order

**Sign-in and the team side (makes real records in the cloud database)**
- [ ] Send the early-access form on the website → the lead shows in `localhost:3000/admin` (admin sign-in first)
- [ ] A founder's very first sign-in shows Wake → Boot → Command Center once; the next sign-in goes straight to the Command Center

**Merged (21 Nov, Arnav: "Yes, merge when green"):** P4 as [#398](https://github.com/ARNAV2684/StratiqAI/pull/398), then P5+P6 as [#399](https://github.com/ARNAV2684/StratiqAI/pull/399), each after CI passed. Along the way, #399 failed the speed check on every page: the Product page's burn card (the app's MetricTile) carried the chart library, and the header link preloads that page everywhere. The card is now plain HTML (all 15 pages under budget again). **S2's portions are all built and merged.** Still open for S2: Arnav's manual test list, the founder test with his own skill, and S2's GitHub issues on his word. Then "Move to the next sprint".

### Left open

- The fresh S2 issues are not created yet: 55 would be created. They're made when Arnav says so.
- This section's latest lines reach the repo's copy with the next plan refresh.
