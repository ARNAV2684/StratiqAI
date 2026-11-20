# ADR-0035 · Nova is the base of the app

- **Plan ID:** L15
- **Status:** Accepted by Arnav, 20 Nov 2026 (the frontend reset). Replaces [ADR-0013](ADR-0013-nova-frontend-reference-only.md) (L12).
- **Arnav, 20 Nov 2026** (master plan, "Frontend reset"): "**Nova is the base of the app.** The Nova frontend in `..\stratiqai-frontend\` is Arnav's own work: the dashboard he built for the Y Combinator demo (31 Oct to 2 Nov), recorded in `..\yc-video\`. It is not the earlier vendors' work. Its screens, look and mascot are ported into the real app (`apps/app`, Next.js) and wired to the real engine and data. This replaces L12 (see L15)." And: "**Nova's own maths doesn't come across.** Nova computes its numbers in the browser from a sample company (`src/engine`, `src/data`). In the real app every number still comes from a saved engine run (rule 7), so the ported screens read saved runs, and use mock practice-company numbers until S8 and S9."
- **Arnav, 20 Nov 2026** (repo setup, asked whose `ai-orb\` and `demo-analysis\` are): "Both are mine. The AI orb, which I have made, was the AI orb which we are using for the YC demo and which is the part of the demo thing which I rebuilt. … The Nova is just the AI orb, which is the Nova, the static AI frontend, and the demo analysis is the YC. It was for the Y Combinator video which we submitted."
- **Date:** 20 Nov 2026
- **Decide by / confirmed in:** Recorded in S0 (the walk's setup, S0.3.1 and S0.6). Built in S2 (chunk S2.2).

## Context

On 18 Nov, L12 ([ADR-0013](ADR-0013-nova-frontend-reference-only.md)) made the Nova frontend a reference only and gave the app a new design. That rested on a wrong label: the repo's rules listed Nova's folder among the earlier vendors' folders, and nobody checked who built it (lesson E05 in the master plan's `10-lessons-learned.md`). Nova is Arnav's own work.

What Nova is: a Vite and React app (Tailwind, Three.js, Framer Motion, Recharts) with its own design system ("Console") and its own plan and backend handoff in its `docs/` folder. Its pages are the boot and wake intros, Command Center, Decision Lab, Health Check, Cash Forecast, Alerts, Memory, Connections and Board Report. Nova itself is the AI orb that roams the product and briefs the founder in plain English.

## Decision

1. **Nova is the base of the V1 app.** Its screens, look and mascot are ported into `apps/app` (Next.js) and wired to the real engine and data.
2. **Nova's maths and sample numbers are not ported** (`src/engine`, `src/data`). The ported screens read saved engine runs, with mock practice-company runs until S8 and S9. Screens never calculate (plan rule 7; lesson E18).
3. **These folders beside the repo are Arnav's own work, not vendor work:**
   - `stratiqai-frontend\`: Nova, the frontend;
   - `ai-orb\`: the AI orb, Nova's face, rebuilt for the YC demo;
   - `yc-video\`: the YC demo video;
   - `demo-analysis\`: his read-through of the vendors' demo site, made for the YC video.

   They are never edited, moved or deleted without his word. The port copies from them; it never changes them.

## Why

- Nova is what Arnav built and showed Y Combinator. A lot of his effort went into it, and it is the look he wants.
- ADR-0013 was based on a wrong label, not on a judgement of Nova.

## Consequences

- [ADR-0013](ADR-0013-nova-frontend-reference-only.md) is superseded. Its file stays as history.
- S2 is rewritten as "The frontend, Nova-based, directed by Arnav" (plan copy: [`../plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md`](../plan/sprints/S02-the-frontend-nova-based-directed-by-arnav.md)). Chunk S2.2 brings Nova into the real app.
- The design work done under ADR-0013 (vision, principles, design system, screen specs, [ADR-0040](ADR-0040-sidebar-rooms.md) sidebar rooms) is kept but is no longer the target. Arnav decides what happens to each piece in S2 ([ADR-0036](ADR-0036-arnav-directs-the-frontend.md)).
- [`CLAUDE.md`](../../CLAUDE.md) lists the four folders as Arnav's work.

## Follow-ups

- S2.2: port Nova into `apps/app`, piece by piece, as Arnav directs.
