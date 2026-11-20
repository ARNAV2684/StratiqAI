# StratiqAI — Nova, the AI CFO (frontend · "the top layer")

A futuristic AI-CFO experience for founders who don't speak finance. **Nova** is a living 3D core that roams the product, flies to whatever it's explaining, and briefs you in plain English, out loud.

> Local only. This folder is not connected to GitHub yet (by design, until Arnav says so).

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open **http://localhost:5173**. Start at `/`, the boot intro. Click **Start my briefing** so the browser allows Nova's voice.

Other commands:

```bash
npm run build
```

```bash
npm run preview
```

## Where things are

| Path | What |
|---|---|
| `docs/00-MASTER-PLAN.md` | Vision, customer, feature inventory (demo → new), IA, sprints |
| `docs/01-DESIGN-SYSTEM.md` | "Mission Control, calm": tokens, type, motion, copy rules |
| `docs/sprints/S0…S8` | Each sprint's objective, scope, checks and result |
| `docs/DEMO-SCRIPT.md` | The 60–90 s YC demo video, click by click |
| `docs/02-DECISIONS-AND-OPEN-QUESTIONS.md` | Decisions made overnight, plus questions for Arnav |
| `docs/03-BACKEND-HANDOFF.md` | What the foundational layer (math engine + memory) must provide |
| `src/config/brand.ts` | Rename Nova, the company, the founder or the accountant here |
| `src/data/company.ts` | **The only place raw numbers live** (sample company) |
| `src/engine/*` | The math engine: pure functions, every number computed |
| `src/nova/*` | Nova: 3D core, companion overlay, console, brain (answers), voice |
| `src/pages/*` | Wake (`/`), Boot (`/boot`), Command Center, Decision Lab, Health Check, Cash Forecast, Alerts, Memory, Connections, Board Report |

## Keyboard

- `Ctrl/⌘ K`: Ask Nova
- `→`: next briefing step
- `Esc`: close Nova or a dialog

The **Brief me** button (top right) replays the current page's briefing, and the speaker icon mutes Nova.
