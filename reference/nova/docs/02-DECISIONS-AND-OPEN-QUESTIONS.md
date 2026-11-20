# Decisions made overnight, and questions for Arnav

## Confirmed by Arnav (31 Oct 2026, before he slept)

- AI CFO name: **Nova** (one constant in `src/config/brand.ts`)
- Look: **3D living orb**
- Demo data: **fictional US seed SaaS, "Northstar Metrics", USD**
- Voice: **on, with a mute toggle** (browser speech)

## Decisions I made, and why (easy to reverse)

| Decision | Why | How to change |
|---|---|---|
| **Vite + React SPA** instead of Next.js | Fastest, most reliable path to a polished demo tonight; no server needed yet | Pages are plain React components; they port to Next.js App Router 1:1 |
| Nova's words appear as a **HUD caption at the bottom** while the orb perches on the panel it's discussing | Speech bubbles next to the orb covered neighbouring panels. Captions read like a film and never hide what Nova points at | `src/nova/NovaCompanion.tsx` |
| Headline runway uses the **projection** (14.2 mo), not simple division (13.6 mo) | Growth is real, so the projection is the honest number; both are shown, with the math | `src/engine/projection.ts` |
| Added **"Default alive?"** (Paul Graham's term) | YC partners will instantly recognise it, and it's the founder's real question | Command Center hero, Ask Nova |
| **Memory** and **Connections** pages added | Your notes: "math engine + persistent" and "foundational layer vs top layer". These pages *show* the architecture | — |
| **Accountant hand-offs** everywhere ("Send to Priya") | Your note: "inherit the finance team, not replace" | `BRAND.accountant` |
| "Today" is fixed to **Thu 12 Nov 2026**, with books closed through October | Makes "last month" vs "current budget" (from your sketch) meaningful and keeps the demo deterministic | `src/config/brand.ts` |
| Dropped the old demo's Roadmap and Feedback modals | Pitch material, not product | — |
| Fonts bundled locally (Sora, Manrope, JetBrains Mono) | Nothing can fail to load while recording | — |

## Open questions (answer when you're up)

1. **Name:** keep "Nova", or something more StratiqAI-branded?
2. **Accountant persona:** keep "Priya Shah, Ledgerline CPAs", or use a real partner firm's name (with permission)?
3. **Numbers story:** happy with a healthy-but-not-default-alive company (14 months of runway)? We could make it tenser (6–8 months) for more drama.
4. **Voice:** browser voices vary by machine. For the video, do you want a premium voice (e.g. ElevenLabs) wired in for just the scripted lines?
5. **Mobile:** it works and stacks cleanly. Do you want a mobile-specific demo moment too (e.g. Nova calling you)?
6. **Pricing/onboarding screens:** out of scope for tonight. Needed for the YC video?
