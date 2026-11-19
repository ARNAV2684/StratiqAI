# Visual direction (W1.3.3)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes. The look follows the shared design tokens, so S2's vision session restyles the site and the app together.

Back to the [website index](README.md).

How the website looks, and how it stays one home with the app.

## The idea in one line

Calm, plain and trustworthy: the website looks like the front door of the app, not like an advert for it.

## One source of truth for the look

The app's design tokens live in [`packages/ui/src/tokens.css`](../../packages/ui/src/tokens.css). The website imports that file and reads the same variables. When the design lane changes a token in sprint S2, the website changes with it and nobody edits the site.

| Token                   | Used on the website for                                    |
| ----------------------- | ---------------------------------------------------------- |
| `--sq-color-bg`         | Page background                                            |
| `--sq-color-surface`    | Cards, the header, form fields                             |
| `--sq-color-text`       | Headings and body text                                     |
| `--sq-color-text-muted` | Supporting text, captions, the footer                      |
| `--sq-color-border`     | Hairlines, card and field borders                          |
| `--sq-color-accent`     | Links, the main button, focus rings, small labels          |
| `--sq-font-sans`        | All text (the system font stack; no web fonts to download) |
| `--sq-radius`           | Corners of cards, fields and buttons                       |

The website may add its own variables for things only a marketing page needs. They are defined in `apps/web/src/app/globals.css`, start with `--web-`, and are built from the shared tokens wherever possible:

| Website-only variable                                    | What it is                                                                                                  |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `--web-max`                                              | The widest the page content gets (about 1,120px)                                                            |
| `--web-prose`                                            | The widest a column of reading text gets (about 68 characters)                                              |
| `--web-section`                                          | The space between page sections                                                                             |
| `--web-color-accent-soft`                                | A pale tint of the accent, for the background of quiet highlights                                           |
| `--web-color-ok`, `--web-color-warn`, `--web-color-risk` | The three status colours for the example Action required list, matching the app's High, Medium and Low tags |
| `--web-color-on-accent`                                  | Text on top of the accent colour                                                                            |

If the design lane later adds a shared token for any of these, the website switches to it and the `--web-` variable is removed.

## Principles

1. **Quiet confidence.** Lots of white space, one accent colour, no gradients, no glow, no stock photos, no decorative illustration.
2. **Words do the work.** The page is mostly type. Headings are short; paragraphs are three lines at most on a phone.
3. **Show the real thing, small.** Where the site shows the product, it shows a plain, simplified panel built in HTML (a runway card, an Action required list, a short conversation), labelled as an example. No screenshots until the app's design is settled in S2.
4. **Same shapes as the app.** Cards with a hairline border and the shared radius; metric cards with a label, a large number and a quiet comparison line; a list with High, Medium and Low tags. A founder who has seen the site recognises the app.
5. **Nothing moves unless it must.** No scroll animations, no carousels, no autoplay. Hover and focus states only.
6. **Light theme only** for now, as in the app's tokens.

## Never Stripe or QuickBooks branding

The "feels like home" rule borrows structure and words, never branding ([ADR-0010](../decisions/ADR-0010-feels-like-home.md)). On the website that means:

- QuickBooks and Stripe appear as **plain text names** only. No logos, no brand colours, no look-alike typefaces, no "partner" badges.
- No green-and-white QuickBooks look and no Stripe-style gradient or slanted section edges.
- A short line under the first mention: "QuickBooks and Stripe are trademarks of their owners. StratiqAI is not affiliated with or endorsed by either."

## Type

- System font stack from `--sq-font-sans`. Nothing to download, so text paints at once.
- Sizes step up on larger screens. Page headline about 2.25rem on a phone and 3.25rem on a desktop; section headings about 1.6rem to 2rem; body 1rem to 1.125rem with a line height near 1.6.
- Headings are semibold, tight letter-spacing, sentence case. Body text is regular weight.
- One `h1` per page. Headings go in order, never skipping a level.

## Colour

- Text on background and text on surface meet WCAG AA contrast (4.5:1 for body text, 3:1 for large text). Muted text is used only at body size or larger.
- The accent is for things you can act on (links, the main button) and for small labels. It is not used for large blocks of colour.
- Status colours appear only in the example Action required list and in form messages, and never carry meaning on their own: each sits beside a word ("High", "Sent", "Check this field").

## Layout

- One column on a phone. Two or three columns from about 768px where the content is a set of equals (steps, plans, proof points).
- Content never wider than `--web-max`; reading text never wider than `--web-prose`.
- 20px side padding on a phone, 32px from tablet up.
- No horizontal scrolling at 375px wide, on any page.
- The header is a simple bar that scrolls away with the page. No sticky bars covering content.

## Components

| Component                      | Notes                                                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Header                         | Wordmark, five links, one button. On a phone the links sit in a native disclosure ("Menu"), which works without JavaScript. |
| Footer                         | Three link columns, the legal entity, the early-access line.                                                                |
| Button                         | One main style (accent background) and one quiet style (border only). At least 44px tall.                                   |
| Card                           | Surface colour, hairline border, shared radius, no shadow.                                                                  |
| Metric card (example)          | Label, large number, comparison line. Marked "Example".                                                                     |
| Action required list (example) | Three rows with High, Medium and Low tags. Marked "Example".                                                                |
| Conversation (example)         | One question, one answer that quotes numbers, and one remembered decision. Marked "Example".                                |
| Plan card                      | Name, price, who it is for, what is included, one button.                                                                   |
| Call-to-action band            | The same closing block on every page: one sentence and the "Get early access" button.                                       |
| Form field                     | Label above, hint below, error text tied to the field. Visible focus ring.                                                  |
| Notice                         | A bordered box for the DRAFT marker on legal pages and the early-access note.                                               |

## Accessibility is part of the look

- A "Skip to content" link is the first thing a keyboard reaches.
- Every interactive element has a visible focus ring in the accent colour, at least 2px, with an offset.
- Touch targets are at least 44px.
- Semantic HTML first: `header`, `nav`, `main`, `footer`, real lists, real buttons and links, `label` on every field.
- Respects "reduce motion": the only transitions are colour changes, and they are switched off when the visitor asks.

The measurable budget is in the [SEO baseline](seo.md#speed-and-accessibility-budget).

## The wordmark

The site uses the name "StratiqAI" set in the system font as its wordmark. The old gold hexagon logo is not used: the brand files have four different golds, no vector version and an open ownership question ([track 3 notes](../reference/tracks/track3-brand.md)). A real logo is a later decision for Arnav and the owner.
