# Build notes: how the site is put together (W2)

Back to the [website index](README.md).

The website is built in [`apps/web`](../../apps/web) from the W1 pages in this folder. This page says where things live, how to run and test the site, and what is not finished.

## Run it

```
pnpm --filter @stratiq/web exec next dev --port 3101
```

Then open http://localhost:3101. (`pnpm dev` at the repo root starts the site on port 3001 with the app.)

The early-access form needs the app for a real send: set `APP_URL` to the app's address (default `http://localhost:3000`). Without the app the form shows its "we couldn't send this, email us" state, which is the designed behaviour.

## Where things live

| What                            | Where                                                                                                                                                                      | Notes                                                                                                                                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pages                           | `apps/web/src/app/**/page.tsx`                                                                                                                                             | One folder per address in the [site map](site-map.md). Server components. The words come from the [wireframes](wireframes.md).                                                                               |
| Header, footer, shared blocks   | `apps/web/src/components/`                                                                                                                                                 | `site-header`, `site-footer`, `blocks` (page top, closing band, notice), `examples` (the "Example" panels)                                                                                                   |
| Site facts                      | `apps/web/src/lib/site.ts`                                                                                                                                                 | Name, headline, legal entity, contact email, navigation, the list of indexed pages                                                                                                                           |
| Plans and prices                | `apps/web/src/lib/plans.ts`                                                                                                                                                | **Provisional** ([ADR-0030](../decisions/ADR-0030-plans-and-prices.md)). Hidden: `showPrices = false` until the owner agrees them (ST6). One edit changes Pricing, the home teaser and the page description. |
| Look                            | `apps/web/src/app/globals.css`                                                                                                                                             | Reads `@stratiq/ui/tokens.css`; website-only variables start with `--web-`. See the [visual direction](visual-direction.md).                                                                                 |
| Titles and descriptions         | `pageMetadata()` in `apps/web/src/lib/metadata.ts`, called by each page                                                                                                    | The table is in [seo.md](seo.md).                                                                                                                                                                            |
| Social image                    | `apps/web/src/lib/og.tsx`, `app/opengraph-image.tsx`, `app/blog/[slug]/opengraph-image.tsx`                                                                                | Drawn in code, 1200 × 630                                                                                                                                                                                    |
| Sitemap and robots              | `app/sitemap.ts`, `app/robots.ts`                                                                                                                                          | DRAFT legal pages and held-back posts are left out                                                                                                                                                           |
| Redirects                       | `siteRedirects` in `apps/web/next.config.ts`                                                                                                                               | The table is in the [URL plan](url-plan.md). Change both together.                                                                                                                                           |
| Blog posts                      | `apps/web/content/blog/*.md`                                                                                                                                               | One file per post, named by its slug. See below.                                                                                                                                                             |
| Early-access form               | `components/early-access-form.tsx` (browser), `app/api/early-access/route.ts` (server), `lib/lead.ts` (the contract's checks), `lib/forward-lead.ts` (the call to the app) | See below.                                                                                                                                                                                                   |
| Analytics and the cookie notice | `lib/analytics.ts`, `components/cookie-notice.tsx`                                                                                                                         | Off unless `NEXT_PUBLIC_POSTHOG_KEY` is set                                                                                                                                                                  |
| Legal pages                     | `app/legal/*/page.tsx`, `components/legal-page.tsx`                                                                                                                        | DRAFT placeholders                                                                                                                                                                                           |

## Settings

| Setting                     | Used for                                                                                    | Default                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `WEB_URL`                   | The site's own address in canonical links, the sitemap and social tags. Read at build time. | `http://localhost:3001`                                                                  |
| `APP_URL`                   | Where the form's server route forwards leads (`{APP_URL}/api/leads`). Read on each request. | `http://localhost:3000`                                                                  |
| `NEXT_PUBLIC_CONTACT_EMAIL` | The public contact address shown on the site                                                | `hello@stratiqai.ai` (**placeholder**, [question 11](README.md#questions-for-the-owner)) |
| `NEXT_PUBLIC_POSTHOG_KEY`   | Switches analytics and the cookie notice on                                                 | empty (off)                                                                              |
| `NEXT_PUBLIC_POSTHOG_HOST`  | The PostHog address events go to                                                            | `https://us.i.posthog.com`                                                               |

None of these is a secret. The website holds no keys.

## The early-access form

1. The browser checks the fields with `checkLead()` and shows messages under each field.
2. It posts JSON to the website's own route, `POST /api/early-access`. The browser never calls the app.
3. The route checks again, then forwards the lead to `POST {APP_URL}/api/leads` with the fields of the [lead form contract](../api/leads.md), including the honeypot `website` and `started_at`.
4. The app's answer is passed back: `201` shows the thank-you message, `400` shows the app's field messages, `429` shows "wait a minute".
5. Anything else (the app is down, `/api/leads` is not built yet, a timeout) becomes `502 {"ok":false,"error":"unavailable"}` and the form says: "We couldn't send this. Your answers are still here. Try again in a moment, or email us at …". Nothing typed is lost.

Two details the accounts lane should know:

- A filled honeypot is answered `201` by the website's route itself and is **not** forwarded. The timing check (under 2 seconds) is left to the app.
- The route passes the visitor's address on **signed** with `LEADS_FORWARD_SECRET` (stabilization ST3; see the [lead form contract](../api/leads.md)), so the app can rate-limit per visitor and not per website server. A bare `x-forwarded-for` isn't trusted.

The form stores nothing itself. There is no database access in `apps/web`.

## The blog

Each post is a markdown file with a few lines of front matter:

```
---
title: 'Post title'
date: 2025-07-31
category: 'Runway & Cash Flow'
summary: 'One or two sentences for the list and for search results.'
readingMinutes: 3
author: StratiqAI
status: published
---
```

- The file name is the address: `runway-not-safety.md` is `/blog/runway-not-safety`.
- `status: published` lists the post, builds its page and adds it to the sitemap.
- `status: held` keeps the text in the repo but builds no page. A held post needs a temporary redirect to `/blog` in `next.config.ts` so its old address does not break. `heldReason` says why.
- The body supports `##` and `###` headings, paragraphs, bullet and numbered lists, `>` quotes, `**bold**`, `*emphasis*` and `[links](address)`. Nothing else, and never raw HTML.

**Migration (W2.3.1).** All seven posts from the old site were read from the public pages on 19 Nov 2026 and saved with their original slugs, titles, dates, categories and text. Four are published. Three are held back because they describe features version 1 does not have ([claims audit](claims-audit.md#blog-posts)); their text is unchanged, waiting for the owner to edit or retire them. The posts had no images.

To publish a held post: edit the text, set `status: published`, and remove its redirect from `next.config.ts` and from the [URL plan](url-plan.md).

## Tests

| Kind                    | Where                          | What it covers                                                                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest)           | `apps/web/src/**/*.test.ts(x)` | The lead checks, the forwarder with a stubbed `fetch` (201, 400, 429, 404, 5xx, refused connection, timeout), the route, the blog reader and markdown renderer, the analytics adapter, the plans                                                                                                            |
| End to end (Playwright) | `e2e/web-pages.spec.ts`        | Every page: status 200, exactly one `h1`, unique title, description, social image, an axe accessibility check, no sideways scroll at 375px, the speed budget; the header, phone menu, footer, 404 page, DRAFT markers; the honesty rule (no banned claim on any page); sitemap, robots and the social image |
|                         | `e2e/web-redirects.spec.ts`    | Every row of the redirect table, in one hop, with the right status                                                                                                                                                                                                                                          |
|                         | `e2e/web-early-access.spec.ts` | Labels, field errors, the exact payload sent, the thank-you, the friendly failure, `?plan=`; and the real "submit → 201" path, which **skips itself** until the app answers on `/api/leads`                                                                                                                 |

Run the website's end-to-end tests from a second checkout without touching ports 3000 and 3001:

```
E2E_WEB_PORT=3101 E2E_APP_PORT=3100 pnpm exec playwright test e2e/web-
```

Add `E2E_WEB_PROD=1` when the site is running as a production build (`next build` then `next start`) to switch on the two speed checks that only mean something there (LCP and JavaScript weight). CI always runs them.

## Not finished, and who finishes it

| Item                                                                         | State                                                                                                                                                                                           | Who                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| W2.1.6 · Legal pages                                                         | DRAFT placeholders only. No legal text has been invented.                                                                                                                                       | The owner, with legal advice (plan S14.4.4)                |
| W2.2.3 · Form end to end (lead in the admin console, team email, auto-reply) | The website's half is built and tested. The full path needs the app's `/api/leads`, the admin console and the emails (S3.3). The Playwright test for it is written and skips itself until then. | Accounts lane                                              |
| Held-back blog posts                                                         | Saved, not published                                                                                                                                                                            | The owner                                                  |
| Analytics against a real PostHog project                                     | The adapter and notice are built and unit-tested; never run against PostHog, because no account exists                                                                                          | Main session, after S14.4.4                                |
| Lighthouse scores                                                            | Run by hand on staging (S15); the automated budget stands in until then                                                                                                                         | Main session                                               |
| Contact address, founder note, programme logos, statistics                   | Left out or a placeholder until the owner answers                                                                                                                                               | The owner ([questions](README.md#questions-for-the-owner)) |
