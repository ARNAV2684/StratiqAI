# S1 — Nova, the AI CFO companion

**Objective:** a living 3D core that can fly to any element, tether to it with light, and explain it in plain English, in text and out loud.

## Scope
- `NovaCore` (R3F): glowing core, wireframe shell, orbit rings and particle halo, with the states `idle | thinking | speaking | alert`
- `useNova` store: `say()`, `brief(steps)`, `next()`, `dock()`, voice on/off
- `NovaCompanion` overlay:
  - flies (spring) next to any `data-nova="id"` anchor
  - draws an SVG tether and a highlight ring
  - shows a speech bubble with typewriter text, Show the math, Next/Skip
- Voice via Web Speech API, with a mute toggle
- Docked bottom-right when idle; clicking Nova opens Ask Nova
- Reduced motion: no flight, a static core

## Acceptance checks
- [x] Flies to anchors and back; the tether follows scroll and resize
- [x] Briefing plays step by step with Next/Skip and the keyboard (→ / Esc)
- [x] Voice speaks and stops on skip/mute
- [x] Only one WebGL canvas for the companion

## Result
**Done, with one design change.** Speech bubbles beside the orb covered neighbouring panels, so Nova now **perches on the corner** of the panel it discusses (the panel glows) and speaks through a **HUD caption** at the bottom, linked to the orb by a dashed line of light. A single WebGL canvas serves the whole app; the boot page has its own, and the two never render at the same time. Voice uses Web Speech with word-boundary pulses driving the orb. Autoplay advances after each spoken line. Reduced motion shows a static core that docks without flying.
