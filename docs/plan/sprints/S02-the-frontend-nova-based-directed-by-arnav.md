> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S2 · The frontend, Nova-based, directed by Arnav

[Master plan](../README.md) · [All sprints](README.md) · previous: [S1](S01-skeleton-that-runs.md) · next: [S3](S03-accounts-invites-and-the-admin-console.md) · how we work: [08](../08-how-we-work-sprint-by-sprint.md) · the flow: [09](../09-recommended-flow.md) · lessons: [10](../10-lessons-learned.md) · this sprint's briefing: `../briefings/S2.md` (written during the walk)

## In simple words

The frontend. Arnav's own Nova dashboard (built for the YC demo) becomes the base of the app. Arnav opens every frontend piece (Nova's screens, onboarding, the admin console, the website) and directs how it should look; then it is built exactly that way. Nothing is deleted until he decides.

## Where it stands (20 Nov 2026)

Rewritten on 20 Nov (the frontend reset). The old S2 work (design tokens, components, draft specs, the parked prototype) exists and is kept; the new S2 has not started.

**Note for when S2 starts (found 20 Nov):** 15 of this page's 24 block IDs (S2.1.x, S2.2.x, …) already belong to old S2 GitHub issues with different text. The issue script skips an ID that already has an issue, so Arnav decides what happens to the old S2 issues (close, retitle or keep) before the new ones are created.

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
