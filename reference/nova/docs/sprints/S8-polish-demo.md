# S8 — Polish + YC demo

**Objective:** make it recordable: a cinematic first 10 seconds, no rough edges in the click path, and a script that works click for click.

## Scope
- Boot screen: Nova wakes up and the data sources connect, then the Command Center opens
- Responsive pass, reduced motion, focus states, Esc / ⌘K
- Clean build, no console errors, one companion canvas, lazy routes
- `docs/DEMO-SCRIPT.md` (60–90 s YC walkthrough) and `README.md`

## Acceptance checks
- [x] `npm run build` is clean, with no console errors on any route
- [x] The demo script works end to end in the browser

## Result
**Done.** Cinematic boot (Nova wakes, sources connect, Start my briefing unlocks voice), real URLs, lazy routes, Ctrl+K / → / Esc, and reduced motion. Production build is clean. See `docs/DEMO-SCRIPT.md`. Known: the three.js chunk is ~306 KB gzipped (lazy-loaded); browser voices differ between machines.
