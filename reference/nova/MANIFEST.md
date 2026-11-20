# Nova snapshot: manifest

**Read-only. Do not edit anything in `reference/nova/`.** It is a copy of Arnav’s Nova frontend
(`..\stratiqai-frontend\`, built by him for the YC demo, 31 Oct to 2 Nov 2026), taken by
`node scripts/reference/snapshot-nova.mjs` (S2.2.1). The original stays the source of truth.
Nova’s maths (`src/engine/`) and sample numbers (`src/data/`) are here to read, never to port:
screens read only from a saved run (lesson E18, `docs/engine/saved-run-contract.md`).

Newest file in the original when copied: 2026-11-02. Files: 70.

## Left out

| What | Why |
|---|---|
| `node_modules/` | installed packages |
| `dist/` | build output |
| `demo-video/` | the YC demo video project (about 100 MB) |
| `public/` | Nova's recorded voice lines and static files (about 7 MB); voice waits on DEC-15 (S2.8.7) |
| `docs/ (all but Markdown)` | screenshots, and the mascot options as HTML and SVG (about 940 files, 11 MB); S2.1.2 reads them in the original |
| `package-lock.json` | npm lock file; the port uses the repo’s pnpm versions |

## Files

| File | Bytes | SHA-256 (first 12) |
|---|---|---|
| `README.md` | 1891 | `07b73536cd05` |
| `package.json` | 1122 | `7ca7abf03936` |
| `index.html` | 740 | `da4475c9aa6c` |
| `vite.config.ts` | 443 | `e42256b2e8e4` |
| `tailwind.config.js` | 3052 | `f8aeb9291f42` |
| `postcss.config.js` | 70 | `f13fcd62daab` |
| `tsconfig.json` | 557 | `d94fb9ff377c` |
| `src/App.tsx` | 2766 | `ac316069a8ea` |
| `src/components/layout/AppShell.tsx` | 8916 | `b0511e36af62` |
| `src/components/MiniProjection.tsx` | 2038 | `9e77dc067c81` |
| `src/components/RunwayChart.tsx` | 4979 | `c737374892df` |
| `src/components/RunwayWaterfall.tsx` | 3770 | `354b65afe243` |
| `src/components/SourceTrace.tsx` | 4077 | `12d99365e0e8` |
| `src/components/Sparkline.tsx` | 862 | `88887fd49c26` |
| `src/components/ui.tsx` | 6505 | `759be3edb83e` |
| `src/config/brand.ts` | 666 | `d5dd2082c466` |
| `src/data/alerts.ts` | 4850 | `52e8fdb28f89` |
| `src/data/company.ts` | 7614 | `eb160061447f` |
| `src/data/ledger.ts` | 5245 | `08c5ba5bbf09` |
| `src/engine/catalog.ts` | 10549 | `7fc6421a5e1f` |
| `src/engine/checks.ts` | 2853 | `c1bf21748014` |
| `src/engine/forecast13.ts` | 2353 | `6ec5bd9cc513` |
| `src/engine/format.ts` | 1637 | `6c21cccd43c5` |
| `src/engine/metrics.ts` | 4240 | `45c84f2a233a` |
| `src/engine/projection.ts` | 5501 | `a2068cf2be40` |
| `src/engine/trace.ts` | 3355 | `87ae11d6a4b4` |
| `src/main.tsx` | 804 | `9e3ac170f275` |
| `src/nova/AnswerCard.tsx` | 4901 | `086ce3c3aa49` |
| `src/nova/brain.ts` | 23502 | `515622ab3685` |
| `src/nova/NovaCompanion.tsx` | 9926 | `bf889c4f48dc` |
| `src/nova/NovaConsole.tsx` | 6549 | `ddd61007f0c9` |
| `src/nova/NovaCore.tsx` | 6337 | `139c00d585ea` |
| `src/nova/NovaMascot.tsx` | 5638 | `3237df477ef1` |
| `src/nova/NovaOrb.tsx` | 18182 | `ff98b2551202` |
| `src/nova/store.ts` | 2817 | `e3260bfb2eb2` |
| `src/nova/usePageBriefing.ts` | 1111 | `bbfa8fc9c3b3` |
| `src/nova/voice.ts` | 4199 | `a591cc7eae3c` |
| `src/pages/Alerts.tsx` | 8389 | `418ce10e4e4a` |
| `src/pages/Boot.tsx` | 4790 | `3fa8e6939989` |
| `src/pages/Command.tsx` | 25511 | `fa1e45dbfba1` |
| `src/pages/Connections.tsx` | 5786 | `14d2af401c79` |
| `src/pages/Forecast.tsx` | 12032 | `e5a1246099ad` |
| `src/pages/Health.tsx` | 4785 | `f688b9c2ca3c` |
| `src/pages/Lab.tsx` | 21240 | `59c668804bfb` |
| `src/pages/Memory.tsx` | 5301 | `d9570d42f7fe` |
| `src/pages/OrbPreview.tsx` | 1523 | `46cdf41b3352` |
| `src/pages/Report.tsx` | 8125 | `f308f98e8b6e` |
| `src/pages/Wake.tsx` | 8230 | `621970607faa` |
| `src/state/app.ts` | 3535 | `248140e74bdc` |
| `src/state/mode.ts` | 943 | `26c7cebcaf8b` |
| `src/styles/base.css` | 3131 | `61e820f27bf2` |
| `src/styles/global.css` | 16104 | `36134c7e7580` |
| `src/styles/tokens.css` | 7110 | `4ef149d337b6` |
| `docs/00-MASTER-PLAN.md` | 11953 | `aed0c56e3235` |
| `docs/01-DESIGN-SYSTEM.md` | 4062 | `d20dcead4b5e` |
| `docs/02-DECISIONS-AND-OPEN-QUESTIONS.md` | 2665 | `ba78ba27bbdd` |
| `docs/03-BACKEND-HANDOFF.md` | 3556 | `36f8c96e9ad3` |
| `docs/04-COMPETITOR-CFO-AI.md` | 5118 | `e1f70b2d7b97` |
| `docs/DEMO-SCRIPT.md` | 3288 | `653599de9339` |
| `docs/improvements/README.md` | 4490 | `a4aaa7f87d93` |
| `docs/sprints/S0-foundation.md` | 1494 | `ca7b13bbea40` |
| `docs/sprints/S1-nova-companion.md` | 1576 | `877b8d18d4a0` |
| `docs/sprints/S2-command-center.md` | 1740 | `f1549b46d56a` |
| `docs/sprints/S3-ask-nova.md` | 1453 | `94dab679b6d8` |
| `docs/sprints/S4-decision-lab.md` | 1141 | `d5ff70039fbf` |
| `docs/sprints/S5-health-check.md` | 1018 | `9e635ee205ed` |
| `docs/sprints/S6-forecast-alerts.md` | 1003 | `be0be5cf5c56` |
| `docs/sprints/S7-memory-connections-report.md` | 1293 | `1258d7647f31` |
| `docs/sprints/S8-polish-demo.md` | 923 | `2b9624d879cb` |
| `docs/sprints/S9-cfo-ai-response.md` | 2315 | `4c2d2c151bb1` |
