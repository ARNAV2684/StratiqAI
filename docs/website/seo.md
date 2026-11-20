# SEO, analytics, speed and accessibility baseline (W1.3.4)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes.

Back to the [website index](README.md).

Page titles and descriptions, social images, the analytics plan (DEC-13, [ADR-0027](../decisions/ADR-0027-product-analytics.md)), and the speed and accessibility budget that block W2.4.1 tests against.

## Titles and descriptions

Pattern: `Page name · StratiqAI`. The home page is the exception. Titles stay under 60 characters and descriptions under 160, so search results do not cut them.

| Page             | Title                                               | Description                                                                                                                           |
| ---------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Home             | StratiqAI · An AI CFO that remembers your decisions | StratiqAI reads your QuickBooks and Stripe, works out your cash, burn and runway, and remembers the why behind every decision.        |
| How it works     | How it works · StratiqAI                            | Connect QuickBooks and Stripe, see your numbers, ask your AI CFO, and get one email each morning with what needs you.                 |
| Product          | Product · StratiqAI                                 | What StratiqAI version 1 does: runway first, an AI CFO that answers from your real numbers, and an Action required list.              |
| Security         | Security · StratiqAI                                | Read-only connections, data kept apart for every company, encrypted connection tokens and an audit log. How we look after your books. |
| Pricing          | Pricing · StratiqAI                                 | Three early-access plans from $260 a month. Every plan includes QuickBooks and Stripe, the dashboard and the AI CFO.                  |
| About            | About · StratiqAI                                   | StratiqAI is built for companies with CFO-level complexity and no full-time finance leader. A product of NeuraCraft LLC, Chicago.     |
| Blog             | Blog · StratiqAI                                    | Practical thinking on runway, cash, hiring and fundraising, for founders who are also the finance team.                               |
| Blog post        | `{post title} · StratiqAI`                          | The post's own summary                                                                                                                |
| Get early access | Get early access · StratiqAI                        | Tell us about your company and a person from our team will reply. No card needed to apply.                                            |
| Privacy policy   | Privacy policy · StratiqAI                          | Draft. How StratiqAI handles personal data.                                                                                           |
| Terms of service | Terms of service · StratiqAI                        | Draft. The terms for using StratiqAI.                                                                                                 |
| Cookie policy    | Cookie policy · StratiqAI                           | Draft. The cookies this website uses.                                                                                                 |
| Not found        | Page not found · StratiqAI                          | —                                                                                                                                     |

## Rules for every page

- One `h1`, which says what the page is about in the reader's words.
- A canonical address (the page's own address on the main host).
- `lang="en"` on the document.
- The three legal pages carry `noindex` and stay out of the sitemap while they are DRAFT.
- The not-found page answers with status 404.
- Images, when there are any, have width, height and alt text. The first version of the site has no images apart from the social image.

## Sitemap and robots

- `/sitemap.xml` is generated from the list of pages plus the published blog posts. Held-back posts and DRAFT legal pages are left out.
- `/robots.txt` allows everything except `/api/` and points to the sitemap.
- The site's base address comes from the `WEB_URL` setting, so the same code is correct locally, on staging and in production.
- While the site runs anywhere but production it should not be indexed. That switch is part of the launch sprint (W3), when hosting exists.

## Social images

- One image for the whole site, 1200 × 630, generated in code (`opengraph-image.tsx`): the wordmark, the headline "An AI CFO that knows your numbers and remembers your decisions.", and the line "QuickBooks + Stripe · read-only", on the page background colour with the accent as a thin rule.
- Blog posts get their own image with the post title in place of the headline.
- Open Graph and Twitter card tags (`summary_large_image`) on every page, using the page's title and description.
- No logo file is needed; see the note on the wordmark in the [visual direction](visual-direction.md).

## Structured data

Kept small and true:

- `Organization` on Home: name StratiqAI, legal name NeuraCraft LLC, the site address, the LinkedIn page.
- `BlogPosting` on each post: headline, date published, author (StratiqAI).

No ratings, reviews, prices or FAQ markup until there is real content to back them.

## Search terms we want to be found for

A starting list to check against in search console after launch, not a promise: "AI CFO", "AI CFO for startups", "startup runway forecast", "runway calculator QuickBooks Stripe", "fractional CFO alternative", "cash burn dashboard for founders". The blog posts already target the runway, burn and hiring-plan questions.

## Analytics plan (DEC-13)

Follows [ADR-0027](../decisions/ADR-0027-product-analytics.md): PostHog with privacy-friendly settings, and a no-op adapter while the key is empty.

| Point                         | Plan                                                                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Switch                        | `NEXT_PUBLIC_POSTHOG_KEY`. Empty means analytics is off: no script is loaded, no cookie is set, no request leaves the page. It is empty locally and in CI.                                                              |
| What we would measure         | Page views, clicks on "Get early access", form started, form sent, form failed.                                                                                                                                         |
| What never goes into an event | Anything typed into the form (name, email, company, the challenge text), and any financial value.                                                                                                                       |
| Cookie notice                 | Appears only when analytics is on. It says what is measured and offers "Accept" and "No thanks". Nothing is recorded before "Accept". When analytics is off there is no notice, because there is nothing to consent to. |
| Cookie policy                 | The policy page lists exactly the cookies the site sets. With analytics off, the site sets none. The page is a DRAFT until the owner signs it off.                                                                      |
| Account                       | Not created yet. Creating it, and adding PostHog to the subprocessors list, is plan block S14.4.4.                                                                                                                      |

In the build (W2.4.3) the adapter is a small module with the same shape as the app's, so turning analytics on later is a setting and a short provider, not a rewrite.

## Speed and accessibility budget

**Per-page allowances (S2.5.2, Arnav, 21 Nov 2026):** "Preferable would be under 300 KB, but if it is needed on that specific page, make a specific special alliance [allowance] for it." and "UI should not sacrifice because of the latency". So 300 KB stays the default; a page whose look needs more gets its own allowance, raised when needed. Today only Home has one: **500 KB**, because Nova's 3D orb alone is about 237 KB compressed (measured 21 Nov: Home 377 KB with the orb, 148 KB without). The allowances live in `e2e/web-pages.spec.ts` (`SCRIPT_ALLOWANCE`).

This is the budget block W2.4.1 checks. The Playwright tests `e2e/web-*.spec.ts` enforce the rows marked **tested** on every page, on every run.

### Accessibility

| Measure                                                | Budget                                                                                                                   | How it is checked                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Automated accessibility rules (axe, WCAG 2.1 A and AA) | 0 violations on every page                                                                                               | **Tested** with `@axe-core/playwright`                                    |
| Headings                                               | Exactly one `h1` per page                                                                                                | **Tested**                                                                |
| Narrow screens                                         | No horizontal scrolling at 375px wide                                                                                    | **Tested**                                                                |
| Document language and title                            | `lang="en"`; a unique title on every page                                                                                | **Tested**                                                                |
| Keyboard                                               | Every link, button and field reachable and usable by keyboard, with a visible focus ring; a "Skip to content" link first | **Tested** for the form and the skip link; the rest by hand before launch |
| Contrast                                               | Body text 4.5:1, large text 3:1                                                                                          | Part of the axe rules                                                     |
| Touch targets                                          | At least 44px                                                                                                            | By hand before launch                                                     |
| Form errors                                            | Tied to their field and announced                                                                                        | **Tested**                                                                |

### Speed

Measured on the production build (`next start`), which is what CI runs.

| Measure                                                | Budget                                                                                                                          | How it is checked                       |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Third-party requests                                   | 0 while analytics is off (no fonts, scripts or trackers from other hosts)                                                       | **Tested**                              |
| Layout shift (CLS)                                     | 0.1 or less                                                                                                                     | **Tested**                              |
| Largest contentful paint (LCP), local production build | 2.5 seconds or less                                                                                                             | **Tested** on the production build only |
| JavaScript sent to the browser on first load           | 300 KB or less, compressed, per page by default; a page that needs more has its own allowance (Home: 500 KB, for Nova's 3D orb) | **Tested** on the production build only |
| Images                                                 | None above the fold in the first version; any later image has width and height and loads lazily below the fold                  | Review                                  |
| Web fonts                                              | None (system font stack)                                                                                                        | Review                                  |

The two rows marked "production build only" are skipped when the tests run against `next dev`, where code is not minified and the numbers mean nothing.

### Lighthouse targets for staging

Lighthouse needs a hosted page to give a fair mobile score, so it is run by hand on staging (S15) and again before launch (W3): Performance 90 or more, Accessibility 100, Best Practices 95 or more, SEO 100, on the mobile profile, for Home, Pricing and Get early access.
