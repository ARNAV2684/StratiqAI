# StratiqAI — Frontend Master Plan ("The Top Layer")

**Status:** v0.1 · started 31 Oct 2026 · **all sprints S0–S9 done** (see each sprint's Result) · local only (not on GitHub until Arnav says so)
**Goal right now:** a beautiful, working, demo-ready frontend for a **Y Combinator demo video**, recorded within ~1 day.
**Goal after that:** use this frontend as the spec for the foundational layer (math engine + persistent memory + integrations), then build the backend.

---

## 1. The customer

**A startup founder who doesn't speak finance.** They're technical or product-minded and they're running a seed-stage B2B SaaS. They have money in the bank, a team, and a vague anxiety about "runway". They don't know what "net burn", "gross margin" or "NRR" mean, and they shouldn't have to learn before they can decide.

What they need, in their own words:

- "Are we okay?"
- "How long until the money runs out?"
- "Can I afford to hire two engineers?"
- "What should I worry about this week?"
- "What do I tell my investors?"

**Design rule that follows from this:** every number appears in *plain English first*, with the technical term second, and the math available on request.

> **"You have about 13 months of money left"** → *Runway: 13.4 mo* → *Show the math: $1.42M cash ÷ $105.8K avg monthly net burn*

## 2. The product idea we're visualising

From Arnav's notes (sketches, 31 Oct 2026):

| Note | What it means for the frontend |
|---|---|
| **Differentiating factor = a *top layer* on a *foundational layer*** | The foundational layer is the deterministic **math engine** plus **persistent memory**. The top layer is the AI CFO experience, and that's what we build now. |
| **"Mathematical formula (math engine) + persistent"** | Every number is traceable to a formula ("Show the math"). The CFO **remembers** past decisions and their outcomes (a Memory page). |
| **Dashboard, B2B metrics** | The Command Center plus Health Check (metrics a SaaS founder and their investors care about) |
| **"Chatbot se pata hi nahi padta"** (a chatbot alone doesn't cut it) | The AI CFO is **not a chat box in a corner**. It's a companion that moves through the product, points at things, and briefs you proactively. Chat is one of its abilities, not the product. |
| **"Not replace. Update according to customer requirement. Inherits the finance team, doesn't replace it."** | The CFO **works with** the founder's accountant/finance team: hand-offs ("Send to accountant"), "verified by" markers, and items flagged for human review |
| **Vision sketch:** top bar → big hero chart with the mascot pointing at it, "layman terms" → *Previous month* panel · bar chart · *Current budget* panel | The literal layout of the Command Center (Sprint 2) |
| **Theme: futuristic, Jarvis** | Dark "mission control" interface: a living AI core, HUD typography, light tethers, a briefing voice |

## 3. The hero feature: the AI CFO companion

**Working name: "Nova".** This is a placeholder: the name lives in one constant (`src/config/brand.ts`), so Arnav can rename it. I avoided "Jarvis" because it's Marvel's trademark.

What it is:

1. **A living core.** It's a small 3D orb (Three.js) with orbit rings and particles. Its state shows in the motion: *idle* breathes, *thinking* spins up, *speaking* pulses with the words, *alert* glows amber.
2. **It roams.** It flies across the screen to whatever it's talking about, draws a light tether to it, and highlights it. That's the "small companion who roams the site with me".
3. **It briefs you.** On arrival it says something like "Good morning, Alex. Here's where Northstar stands…" and walks through the dashboard section by section, in plain English, optionally **out loud** (browser speech).
4. **It answers.** Ask anything in the top command bar, for example "Can we afford two engineers?". It answers with a verdict, the numbers, a mini chart, and next steps, and it can open the Decision Lab with the scenario pre-loaded.
5. **It's honest about the math.** Every answer has "Show the math" and "Send to my accountant".
6. **It remembers.** Decisions you model or accept go into Memory, with what the CFO predicted. Later you'll see what actually happened.

## 4. Feature inventory: demo → new product

Source: `../demo-analysis/FRONTEND-ANALYSIS.md` and the 64 screenshots. These are **features to keep, not designs to copy.**

| Demo feature | Works in demo? | In new frontend as | Sprint |
|---|---|---|---|
| Executive summary KPI cards | Static | **Command Center**: Vital Signs strip (plain-English first) | S2 |
| 24-mo projected cash, Best/Base/Worst | Static chart | Hero "Money Runway" chart with scenario switch | S2 |
| Key insights / quick actions | Static | Nova's briefing plus suggested questions | S1–S3 |
| Revenue vs Burn bars | Static | "In vs Out" bar chart (sketch, bottom middle) | S2 |
| — (new, from sketch) | — | **Previous Month** recap panel, **Current Budget** panel | S2 |
| Change metrics | Works (checkbox modal) | **Pin metrics** to the Vital Signs strip | S2 |
| Change scenario | Works | Scenario switch on the hero chart plus the Decision Lab | S2/S4 |
| Scenario assumptions (Base/Worst/Best/Custom) | Works | Decision Lab → assumptions sliders | S4 |
| Decision Simulator (hire, churn, vendor, raise, deal) | Works | **Decision Lab**: levers, live chart, Nova's verdict | S4 |
| CFO Assistant chat | Regex canned replies | **Ask Nova**: command bar plus console with rich answer cards | S3 |
| Call StratiqAI CFO (voice) | ElevenLabs embed | Nova speaks (browser TTS for the demo); voice call later | S1 |
| Insights (why it matters / next step) | Static | **Health Check**: every metric as "What / Why it matters / What to do / Show the math" | S5 |
| Investor metrics (Burn multiple, Rule of 40, NRR) | Static | Health Check → "What investors see" | S5 |
| 13-week cash forecast, AR, payables | Static | **Cash Forecast**: weekly in/out, who owes us, what we owe | S6 |
| Action Required (severity alerts) | Mark reviewed (memory only) | **Alerts**: Nova's to-do list, with "Handle with Nova" and "Send to accountant" | S6 |
| Integrations | Excel only, rest disabled | **Connections**: sources with sync status (demo data) | S7 |
| Download report | `window.print` | **Board Report**: printable investor update | S7 |
| Roadmap (V1/V2/V3) | Static modal | Not in product UI (lives in the pitch, not the app) | — |
| Guided tour | 13 steps | Replaced by **Nova's briefing**: the mascot is the tour | S1/S2 |
| Feedback | Fake | Dropped for now | — |
| — (new, from notes) | — | **Memory**: decisions plus outcomes ("persistent" layer) | S7 |
| — (new, from notes) | — | **Accountant hand-off and "verified" markers** ("inherit, not replace") | S3/S6 |

## 5. Design direction (summary; full detail in `01-DESIGN-SYSTEM.md`)

**"Mission Control, calm."** A retro-futurist HUD crossed with luxury minimalism.

- **Not** a neon gamer UI and **not** a light SaaS template.
- It should feel like a private command room where an intelligence is quietly watching your money.
- **Differentiation anchor:** the **living orb that flies to what it's explaining and tethers itself with a line of light.** Screenshot it with the logo removed and you'd still know it's this product.
- **DFII (frontend-design skill):** Impact 5 + Fit 4 + Feasibility 4 + Performance 3 − Consistency risk 2 = **14 (Excellent)**.

## 6. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Build | **Vite + React 19 + TypeScript** | Fastest path to a polished SPA for the demo. No server is needed yet. Pages port cleanly to Next.js later if we want SSR. |
| Styling | **Tailwind CSS 3** + CSS variables | Tokens in one place (`src/styles/tokens.css`) |
| Motion | **Framer Motion** | Mascot flight, page transitions, staged reveals |
| 3D | **three + @react-three/fiber + drei** | The Nova core |
| Charts | **Recharts** + custom SVG where it matters | Fast and themeable |
| State | **Zustand** | Companion store, scenario store, memory store |
| Routing | **react-router 7** | Real URLs per page (the demo had none) |
| Fonts | **Sora** (display), **Manrope** (body), **JetBrains Mono** (HUD numbers/labels), bundled via @fontsource | No network dependency while recording |
| Colors | CSS variables in `src/styles/global.css`, with RGB channels so Tailwind opacity modifiers work | One place to re-skin |
| Voice | Web Speech API `speechSynthesis` | Zero-setup voice for the demo |
| Data | `src/data/company.ts` (sample company) → `src/engine/*` (pure functions) | **Every number is computed, never typed twice**, which fixes the demo's inconsistent-figures bug |

## 7. Information architecture

```
/            → Wake: phone lock screen, Nova messages you first → tap → /command
/boot        → Boot: "Nova is waking up" intro (skippable) → /command
/command     → Command Center (the sketch): briefing bar · hero runway chart + Nova · previous month · in-vs-out bars · current budget · vital signs
/lab         → Decision Lab: "What if…" (hire, raise, churn, cut, deal) + scenarios
/health      → Health Check: every metric explained (founder + investor views)
/forecast    → Cash Forecast: next 13 weeks, who owes us, what we owe
/alerts      → Alerts: Nova's to-do list, by urgency
/memory      → Memory: decisions, predictions, outcomes
/connections → Data sources
/report      → Board Report (printable)
Global: left rail nav · top command bar ("Ask Nova…") · Nova companion overlay · Nova console (drawer)
```

## 8. Sprints

Each sprint has its own file in `docs/sprints/`, with an objective, scope, acceptance checks, and a result section filled in at the end.

| Sprint | Name | Objective (one line) |
|---|---|---|
| **S0** | Foundation | App scaffold, design tokens, shell (rail + command bar), sample data, and math engine with consistent numbers |
| **S1** | Nova (the companion) | 3D core, companion overlay that flies to anchors with tether and highlight, speech bubble, typewriter text, voice, briefing queue |
| **S2** | Command Center | The sketch, built: hero runway chart + Nova + previous month + in/out bars + current budget + vital signs + pin metrics + scenario switch + morning briefing |
| **S3** | Ask Nova | Command bar plus console; intent engine computes real answers; rich answer cards; "Can we hire two engineers?" end to end |
| **S4** | Decision Lab | Levers plus scenarios, live projection with ghost line, Nova's verdict, save to Memory |
| **S5** | Health Check | Metric explainers (plain → technical → math), founder vs investor view |
| **S6** | Cash Forecast + Alerts | 13-week view, receivables and payables, alert queue with hand-offs |
| **S7** | Memory, Connections, Board Report | Persistent-memory story, data sources, printable investor update |
| **S8** | Polish + demo | Boot intro, responsive, reduced motion, a11y pass, build check, YC demo script |
| **S9** | Answer to cfo.ai | Nova messages you first (Wake), trace to source, runway waterfall, checks-passed line, plan vs actual |

## 9. Definition of done (whole frontend)

- `npm run build` passes with no type errors, and `npm run dev` runs at http://localhost:5173.
- All 8 routes render. Nova works on every page (a contextual line per page).
- No number on screen is hard-coded in a component. They all come from `src/engine`.
- `prefers-reduced-motion` disables flight, tethers and 3D motion, leaving a static orb.
- Keyboard accessible (focus rings, Esc closes overlays, ⌘K/Ctrl+K opens Ask Nova).
- `docs/DEMO-SCRIPT.md` gives a 60–90 second YC video walkthrough that works click for click.

## 10. Out of scope (for now)

Real auth, real integrations, a real LLM, and a backend. The intent engine is deterministic and scripted for the demo, but it's built behind an interface (`askNova(question) → Answer`) so a real LLM and the math engine API can replace it later without UI changes.
