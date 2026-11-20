# S9 — Answer to cfo.ai

**Objective:** take the strongest ideas from cfo.ai (see `../04-COMPETITOR-CFO-AI.md`), apply them in our own style, and keep the focus on founders who don't speak finance.

## Scope
- [x] **Nova messages you first:** `/` is now a phone lock screen at 7:04 AM (`src/pages/Wake.tsx`):
  - the main notification says the books synced overnight, shows the checks result, months of runway, and the one thing that needs the founder today
  - an older notification from yesterday covers the late invoice
  - tapping it opens the Command Center, and that tap also unlocks voice
  - the old boot sequence moved to `/boot`
- [x] **Trace to source:** any October number can be opened down to the transactions behind it (`src/engine/trace.ts`, `src/data/ledger.ts`, `src/components/SourceTrace.tsx`):
  - entry points are "Show the math" → "Trace", and the category names in "What changed"
  - each trace shows a tie-out line ("Adds up exactly"), the source chips (QuickBooks / Stripe / Mercury / Gusto) and "Send to Priya"
- [x] **Runway waterfall in the Decision Lab:** shows Today → each decision → Result, in months (`runwayWaterfall` in `src/engine/projection.ts` and `src/components/RunwayWaterfall.tsx`):
  - decisions are applied in order, so the bars always add up
  - a dashed line marks the 12-month line investors look for
  - Nova's Lab briefing reads it left to right
- [x] **"Checks passed" trust line:** "214 checks passed" on the Command Center, the Wake notification and Boot (`src/engine/checks.ts`).
- [x] **Plan vs actual, founder-style:** shown on the Command Center and in the briefing ("We said we'd spend … we spent …").

## Acceptance
- [x] All 13 traceable numbers add up exactly to the figure on screen: revenue, spend, net burn, cash, subscriptions, services, and the 7 spend categories.
- [x] Hire 2 + raise $1.5M at month 6 gives 14.2 → −3.0 → +18.8 → 30+ months. The −3.0 matches Nova's answer to "can we hire two engineers?" (14.2 → 11.2).
- [x] `npm run build` is clean, and the in-app browser shows no console errors from the app.

## Result
Done. The demo video should now open on the Wake screen, which makes a better first 5 seconds than the boot sequence. `demo-video/` still has the old walkthrough, so it needs re-recording to show S9.
