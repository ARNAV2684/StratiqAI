# Arnav's frontend vision

Back to the [design index](../../README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

**Status: Open. Arnav will run this as a dedicated session later, with sketches, before S9 builds the real screens (his answer on 19 Nov 2026).** Block S2.1.1. This page is a template. It is filled in during the session, with his sketches.

## Questions to ask

### Look and feeling

1. In three adjectives, how should the app feel the moment it opens?
2. Which products do you admire for their look, and what exactly do you like in each?
3. Colour: which direction do you want (warm or cool, one accent or several)? Any colours you rule out?
4. Type: a clean sans-serif throughout, or a different face for headlines and numbers?
5. Light only, dark only, or both? Which is the default?
6. Density: airy with few numbers per screen, or compact like a spreadsheet?
7. Logo and wordmark: is there one, or a direction for one? Where does it sit?

### The product

8. How should the AI CFO present itself: a name, a face or mark, a tone? Does it stay "AI CFO" or get a name?
9. What must Home show first, before anything else?
10. Your notebook idea for scenarios, "if I do this, this happens" next to "right now": how do you picture it on screen?
11. Which charts do you like, and which do you never want to see?
12. On a phone, what are the two or three things a founder must be able to do?
13. Onboarding tone: brisk and businesslike, or warm and guided?

### Limits

14. What must never appear in the app (words, patterns, visual styles)?
15. How should the website and the app relate: one look, or cousins?
16. Is anything in the current gallery or prototype wrong at first sight?

## Answers

_To be filled in during the session._

## Sketches

_Photos or scans of Arnav's sketches go in `docs/design/vision/` and are linked here._

## How the vision lands

1. Restyle through `packages/ui/src/tokens.css` (colour, type, spacing, radius, elevation, motion). Components hold no raw values, so the whole app follows.
2. Review every component and state in the gallery at `/design`.
3. Review every screen in the prototype at `/prototype`.
4. Update the [principles](../../principles.md) and the screen specs in `screens/` where the vision changes them, then remove the "Provisional" notices.
