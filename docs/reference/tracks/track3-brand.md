# Track 3 · Brand assets (summary)

Back to the [track notes](README.md).

Written 11 Nov 2026. Source: the Drive folder "StratiqAI_Brand_Assets_Final" (44 files, all last changed 28 Jul 2026). Reference only: the app gets a new design (L9, L12), so this records what exists, not what to copy.

## In short

The earlier contractor delivered a starter kit, not a brand system: one logo idea resized into about 40 PNGs, a guidelines document, two token files (CSS and JSON) and a swatch image. The guidelines document is the useful part. The image files are placeholders at best.

## What is in the folder

| Folder | Contents | Notes |
|---|---|---|
| `01_Logos/PNG/` | 21 PNGs: horizontal, logomark and stacked | No SVG, EPS or PDF. No white, one-colour or dark-background lockups |
| `02_Favicons/` | `.ico`, 16–64px PNGs, Apple and Android icons | No `favicon.svg`, no web manifest |
| `03_Social/` | LinkedIn cover and profile, Open Graph image | The logo on a flat background; no tagline or message |
| `04_Email/` | Signature logo 600×150 | — |
| `05_Brand_Tokens/` | CSS, JSON, swatch image | CSS and JSON match the guidelines (14 colours); the swatch shows only 8 |
| `06_Source_Files/` | 7 raw PNGs | "Vector Logo" is a PNG with a painted checkerboard, not a vector |
| `07_Guidelines/` | Brand Guidelines v1.0 (Word) | The substance of the kit |

## What the old brand says

- **Positioning:** "Most tools help founders build a financial model. StratiqAI helps founders run the company with financial clarity."
- **Product line:** an AI-native financial memory platform for Seed-to-Series B founders without a CFO. (The owner retired the "Seed-to-Series B" wording in his answer to Q21.)
- **Tagline:** "Your Company's Financial Memory. Always On."
- **Logo:** a gold hexagon holding an upward arrow and three bars, beside the word "StratiqAI".
- **Colours:** gold `#EEC02D`, near black `#1A1A1A`, cream `#F9F8F6`, white, light grey `#F4F3F0`; status green `#16A34A`, amber `#D97706`, red `#EF4444`.
- **Type:** Inter for everything; Playfair Display italic for emphasis.
- **Layout:** 4px base unit, 6–16px radii, 0.5px borders.
- **Voice:** "a CFO friend": direct, specific, founder-first, honest about what is not built. Example: "You have 11 months of runway. That's tighter than it sounds."
- **Tools it names:** Framer for the website, GoDaddy DNS, EmailJS, Tabler icons, Chart.js. The document prints EmailJS identifiers and the founder's direct email, so strip those before sharing it outside.

## Quality problems in the files

- **Four different golds:** `#EEC02D` in the source file, `#FABB17` in logomarks and favicons, `#EBB420` in horizontal logos, and `#EBC342` in the POC app's SVG.
- The "transparent" horizontal logo is only about 8% transparent and shows a pale box on dark backgrounds.
- The final "I" of the wordmark touches the right edge, breaking the kit's own clear-space rule.
- The wordmark typeface is not Inter, so logo type and screen type differ.
- No accessibility test of gold on cream or white, which is very low contrast.
- The README points to a file that does not exist and describes the product differently from the guidelines.

## How it compared with the two front ends (as of 11 Nov)

| Area | Brand kit | "Nova" demo front end | POC app |
|---|---|---|---|
| Accent | Gold | Blue | Dark slate |
| Background | Warm cream | Cool paper, plus a graphite dark mode | White |
| Fonts | Inter + Playfair Display | Host Grotesk + Atkinson Hyperlegible Mono | Uncut Sans |
| AI persona | "AI CFO" card | Nova, a named blue orb that speaks | "AI assistant" icon |
| Big idea | "Financial Memory. Always On." | "Your CFO messages you first." | — |

Only the name "StratiqAI" and the spirit of the voice carried over. Under the plan, both front ends are reference only.

## Open questions it left

1. Who made the original logo, and is it AI-generated? That matters for ownership and trademark.
2. The live site still uses the gold kit; see the [website audit](../website-audit-2026-11-18.md).
3. Which positioning line is current? Settled by the owner's Q21: the customer line is "companies with CFO-level complexity and no full-time finance leader" and the pitch line is "continuous AI finance that remembers the why behind every decision".

## What matters for V1

- No rule for the engine or the data comes from the brand folder.
- The three status colours imply a three-level scale, which fits the High, Medium and Low tags on the Action required list.
- Sample customer and vendor names are fictional; use them for demo screenshots.
