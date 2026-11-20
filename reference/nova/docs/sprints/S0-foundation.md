# S0 — Foundation

**Objective:** a running app shell with the design tokens, fonts, routing, sample company data and a pure math engine. After this sprint, every later sprint only adds UI.

## Scope
- Vite + React 19 + TS + Tailwind 3 + Framer Motion + R3F + Recharts + Zustand + react-router 7
- `src/styles/global.css`: every color token as a CSS variable (plus RGB channels), mapped into Tailwind
- Bundled fonts: Sora, Manrope, JetBrains Mono
- `src/config/brand.ts`: product name, Nova's name, founder, company
- `src/data/company.ts`: 12 months of history (Nov 2025 → Oct 2026) covering revenue, spend by category, headcount, customers and cash
- `src/engine/`: pure functions for runway, burn, growth, margin, burn multiple, rule of 40, NRR, projections, the 13-week forecast and formatting
- Shell: left rail nav, top command bar, page frame, 8 routes

## Acceptance checks
- [x] `npm run dev` serves on :5173 and `npm run build` passes typecheck
- [x] All routes are reachable from the rail with a visible active state and real URLs
- [x] One source of truth for every number

## Result
**Done.** All checks pass. The scaffold runs on :5173 and `npm run build` is clean. Tokens use RGB channels so Tailwind opacity modifiers work; I found and fixed a silent bug here where `border-arc/15` rendered white. The engine was checked end to end: cash $1,367,800, expected-path runway 14.2 months (Jan 2028), simple runway 13.6 months, default-alive growth needed 6.2%/mo vs 4.9% today.
