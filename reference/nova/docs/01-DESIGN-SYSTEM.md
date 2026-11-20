# Design System: "Console"

Redesigned on 1 Nov 2026 with Hallmark (theme: Console, full redesign). The old "Mission Control" cyan HUD system is in `.hallmark/backup/` if it's ever needed again.

## Direction

- **Feeling:** a calm, trustworthy instrument kept by careful people. It's not a sci-fi control room.
- **Nova is the one warm presence.** Nova is **Holo Tally in Gold**: a terminal drawn as a gold hologram above a small emitter, chosen on 2 Nov 2026 from `docs/mascot-options/`. Its mouth is a live chart: it rises in green when idle, shows a loader while thinking, becomes an equaliser while speaking, and drops in ruby red with worried brows and a red wash on an alert. Its eyes blink and follow the pointer, and it perches just above whatever it is explaining. Tokens: `--color-nova*` in `tokens.css`; component: `src/nova/NovaMascot.tsx`.
- **Two modes:**
  - **Paper** (light): warm paper with dark ink.
  - **Graphite** (dark): three graphite steps.

  The switch is the sun/moon button in the top bar. With no saved choice, the app follows the OS setting.

## Two meanings, never swapped

| Colour | Means | Used for |
|---|---|---|
| **Amber** (`--color-accent`) | a person | Nova, a deviation ("ahead of pace", "this week"), the one primary button, a decision you switched on |
| **Cool blue** (`--color-cool`) | an instrument | every chart series that argues, readings, dates in the memory trail, the chosen scenario |
| **Ok / bad** | status and diffs | waterfall steps, "what changed", the late-invoice bars |

Nothing else gets colour. Amber is never a field; it's used for chips, text and the primary button only.

## Tokens

Every colour and face lives in `src/styles/tokens.css`, which has three blocks:
- `:root` holds the paper colourway.
- `[data-mode="dark"]` holds graphite.
- A `prefers-color-scheme` block covers OS auto mode.

Tailwind reads the tokens by name (`bg-paper-2`, `text-muted`, `border-rule`, `text-accent`, `bg-cool-soft`…) through `tailwind.config.js`. There are no hex values in components; the linter checks this.

Some colours stay fixed in both modes:
- **Device tokens** (`--color-device-*`): the phone on the Wake screen.
- **Print tokens** (`--color-print-*`): the Board Report, which always stays on paper.
- **Nova tokens** (`--color-nova-*`): the mascot.

## Type

- **Host Grotesk** handles reading, headings, labels and buttons. Labels are sentence case, a step smaller, untracked.
- **Atkinson Hyperlegible Mono** (`.num`, `.reading`) is used only for measured figures. One reading per screen is set large (`.reading`, 4.5rem).
- A figure inside a sentence stays in the reading face with tabular numerals (`.tabular`).

## Surfaces

- `.panel` is a 1px hairline with the panel step inside, radius 10px.
- `.panels` is a group of panels cut from one surface with 1px seams. Most screens use it.
- `.well` is the deepest step, for math, charts inside cards, and changed rows.
- There are no shadows, glows, gradients or dot grids.

## Controls

| Class | Use |
|---|---|
| `.btn` | outline button |
| `.btn-primary` | amber, one per screen |
| `.btn-quiet` | text-like button |
| `.btn-sm` | smaller size |
| `.icon-btn` | icon-only button |
| `.link` | text link |
| `.chip`, `.chip-person`, `.chip-reading`, `.chip-ok`, `.chip-bad` | status chips |
| `.field` | text input |
| `.range` | slider |
| `.table` | data table |

Every control has hover, active, focus-visible and disabled states. App controls are 32 to 40px tall.

## Motion

Values change when their source does. Nova breathes (3.6s), blinks, and its mouth moves with each spoken word. There are no page reveals. Reduced motion stops the breathing and the transitions.

## The audit trail

`.hallmark/` holds:
- the before and after lint reports
- `compare.html` (the before and after screenshots side by side)
- the log
- `copy-changes.txt` (every reworded line)

The stamp at the top of `src/styles/global.css` records the theme, the two waivers (the mascot, and the Wake notification's tap size) and every reworded or dropped item.
