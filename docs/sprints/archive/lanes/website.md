# Website lane · status

Back to the [sprints index](../../README.md) · plan: [website lane](../../../plan/07-website-lane.md) · docs: [`docs/website/`](../../../website/README.md).

The lane's own status page for the overnight run of 19–20 Nov 2026. `PROGRESS.md` is the main session's; this page is where the website lane keeps its place.

## W1 · Story and structure

Branch `w1-story`, one pull request "W1 · Website story". Everything is **draft, awaiting Arnav's approval**.

| Block                                  | State                                                                                                                            | Where                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| W1.1.1 · Message hierarchy             | Done (draft)                                                                                                                     | [message.md](../../../website/message.md)                       |
| W1.1.2 · Claims audit                  | Done (draft)                                                                                                                     | [claims-audit.md](../../../website/claims-audit.md)             |
| W1.1.3 · Owner reviews the claims list | **Blocked:** needs the owner (20 Nov call)                                                                                       | [Questions](../../../website/README.md#questions-for-the-owner) |
| W1.1.4 · Tone                          | Done (draft)                                                                                                                     | [tone.md](../../../website/tone.md)                             |
| W1.2.1 · DEC-04 code or Framer         | Done: already decided in [ADR-0018](../../../decisions/ADR-0018-website-in-code.md) (provisional), linked from the website index | [README](../../../website/README.md#decisions)                  |
| W1.2.2 · Site map                      | Done (draft)                                                                                                                     | [site-map.md](../../../website/site-map.md)                     |
| W1.2.3 · URL plan                      | Done (draft)                                                                                                                     | [url-plan.md](../../../website/url-plan.md)                     |
| W1.2.4 · DEC-17 domains                | **Blocked:** needs the owner (who controls DNS). [ADR-0031](../../../decisions/ADR-0031-domains.md) stays open                   | [Questions](../../../website/README.md#domains-w124-dec-17)     |
| W1.3.1 · Home wireframe                | Done (draft)                                                                                                                     | [wireframes.md](../../../website/wireframes.md)                 |
| W1.3.2 · Other wireframes              | Done (draft)                                                                                                                     | [wireframes.md](../../../website/wireframes.md)                 |
| W1.3.3 · Visual direction              | Done (draft)                                                                                                                     | [visual-direction.md](../../../website/visual-direction.md)     |
| W1.3.4 · SEO baseline                  | Done (draft)                                                                                                                     | [seo.md](../../../website/seo.md)                               |

## Decisions taken in W1 (all provisional: decided autonomously 19–20 Nov; Arnav to confirm)

None of these needed a new ADR; each follows a plan recommendation or the honesty rule.

1. **Headline:** "An AI CFO that knows your numbers and remembers your decisions." The owner's customer line and pitch line are used word for word beneath it.
2. **No statistics, logo walls, founder credentials, waitlist count, spot counters or dates** on the new site until the owner supplies proof ([claims audit](../../../website/claims-audit.md)).
3. **SOC 2 wording:** "We are building to SOC 2 controls. We are not certified yet." No date.
4. **Addresses:** `/how-it-works`, `/product`, `/security`, `/pricing`, `/about`, `/blog`, `/early-access`, `/legal/privacy`, `/legal/terms`, `/legal/cookies`. No separate contact page.
5. **Redirects:** permanent for renamed pages; temporary where the owner still has a call to make (EULA, simulator, sample report, the three held-back posts).
6. **Blog:** all seven posts are saved; four are published and three are held back because they describe features that are not in version 1.
7. **Wordmark in type,** not the old gold hexagon logo.
8. **Contact address:** `hello@stratiqai.ai` as a placeholder in one setting, pending the owner.
9. **The speed and accessibility budget** in [seo.md](../../../website/seo.md#speed-and-accessibility-budget) is what W2.4.1 tests.

## How to demo W1

Read [`docs/website/README.md`](../../../website/README.md) and follow the links. There is nothing to run.

## W2 · Build the new site

Branch `w2-site`, one pull request "W2 · Build the site". How it is put together: [build-notes.md](../../../website/build-notes.md).

| Block                                                         | State                                                                                                                             | Notes                                                                                                                                                               |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W2.1.1 · Layout, navigation, footer                           | Done                                                                                                                              | Header with a no-JavaScript phone menu, footer with NeuraCraft LLC, Chicago, skip link                                                                              |
| W2.1.2 · Home                                                 | Done                                                                                                                              | Built from the wireframe, section for section                                                                                                                       |
| W2.1.3 · How it works and Product                             | Done                                                                                                                              | Product has a plain "Not in version 1" list                                                                                                                         |
| W2.1.4 · Security                                             | Done                                                                                                                              | The version 1 controls in plain words; "building to SOC 2 controls", no date                                                                                        |
| W2.1.5 · Pricing and About                                    | Done                                                                                                                              | $260, $280, $400 a month, marked provisional in `src/lib/plans.ts`; no counters or deadlines. About leaves the founder note out until the owner supplies it         |
| W2.1.6 · Legal pages                                          | **Awaiting sign-off:** three DRAFT placeholder pages are built and marked `noindex`. The real text needs the owner (plan S14.4.4) | No legal text was invented                                                                                                                                          |
| W2.2.1 · Form on the lead contract                            | Done                                                                                                                              | Posts to the site's own `/api/early-access`, which forwards to `{APP_URL}/api/leads`                                                                                |
| W2.2.2 · Validation, bot protection, success and error states | Done                                                                                                                              | Honeypot `website`, `started_at`, friendly failure with the email fallback                                                                                          |
| W2.2.3 · End to end (admin console, team email, auto-reply)   | **Blocked:** needs the app's `/api/leads`, the admin console and the emails (accounts lane, S3.3)                                 | The Playwright test is written and skips itself until `/api/leads` answers; the fallback path is tested now                                                         |
| W2.3.1 · Export the blog                                      | Done                                                                                                                              | All seven posts saved as markdown with their original slugs, read from the public site on 19 Nov                                                                    |
| W2.3.2 · Blog list and post pages; redirects                  | Done                                                                                                                              | Four posts published, three held back with temporary redirects to `/blog`                                                                                           |
| W2.4.1 · Speed and accessibility checks                       | Done                                                                                                                              | `e2e/web-pages.spec.ts`: one `h1`, axe, 375px, CLS, no third-party requests; LCP and JavaScript weight on the production build. Lighthouse by hand on staging later |
| W2.4.2 · Social images and metadata                           | Done                                                                                                                              | One generated image for the site, one per post                                                                                                                      |
| W2.4.3 · Analytics and cookie notice                          | Done, **not verified against PostHog**                                                                                            | A no-op while `NEXT_PUBLIC_POSTHOG_KEY` is empty. No account exists yet                                                                                             |

## Decisions taken in W2 (all provisional: decided autonomously 19–20 Nov; Arnav to confirm)

1. **Honeypot hits stop at the website.** The site's route answers `201` to a filled honeypot and does not forward it. The timing check stays with the app.
2. **The route passes `x-forwarded-for` on** so the app can rate-limit per visitor.
3. **Any answer from the app other than 201, 400 or 429 becomes `502 unavailable`** and the form asks the visitor to email us. Nothing typed is lost.
4. **No markdown or validation library.** A small renderer and hand-written checks, both unit-tested. The only new dependency is `@axe-core/playwright` (root, dev only).
5. **No PostHog library.** When analytics is switched on, events go to PostHog's capture endpoint with `fetch`, only after "Accept", with a per-visit id held in memory and no cookie.
6. **Blog descriptions** use the author's own summaries, which run past 160 characters; the 160 limit applies to the site's own pages.
7. **Legal pages are `noindex`** and left out of the sitemap while they are DRAFT.

## How to demo W2

```
pnpm --filter @stratiq/web exec next dev --port 3101
```

Open http://localhost:3101. Walk the header links, open Pricing and press "Apply as a Design Partner", and send the form: without the app's `/api/leads` it shows the "we couldn't send this" state.

Tests: `E2E_WEB_PORT=3101 E2E_APP_PORT=3100 pnpm exec playwright test e2e/web-` (127 tests; one skips itself until `/api/leads` exists) and `pnpm --filter @stratiq/web test` (58 unit tests).
