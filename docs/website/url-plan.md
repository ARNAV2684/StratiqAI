# URL plan and redirects (W1.2.3)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes.

Back to the [website index](README.md).

Which addresses the new site uses, and where every address of today's site goes, so that no link or search result breaks when the domain moves from Framer (sprint W3).

## Rules for addresses

- Lower case, words joined by hyphens: `/how-it-works`, `/early-access`.
- No trailing slash. No file extensions.
- Legal pages sit together under `/legal/`.
- Blog posts keep their slugs exactly as they are today.

## Today's addresses

Taken from the live site's `sitemap.xml` on 19 Nov 2026 (19 addresses), which lists more than the plan's block names.

| Today's address                        | What happens                  | New address      | Type            |
| -------------------------------------- | ----------------------------- | ---------------- | --------------- |
| `/`                                    | Kept                          | `/`              | —               |
| `/pricing`                             | Kept                          | `/pricing`       | —               |
| `/blog`                                | Kept                          | `/blog`          | —               |
| `/blog/runway-not-safety`              | Kept                          | same             | —               |
| `/blog/five-metrics-youre-misusing`    | Kept                          | same             | —               |
| `/blog/modeling-first-10-hires`        | Kept                          | same             | —               |
| `/blog/capital-efficiency-flywheel`    | Kept                          | same             | —               |
| `/blog/smart-funding-ai-capital-stack` | Held back, redirected for now | `/blog`          | Temporary (307) |
| `/blog/cash-flow-score`                | Held back, redirected for now | `/blog`          | Temporary (307) |
| `/blog/ai-native-finance-tools`        | Held back, redirected for now | `/blog`          | Temporary (307) |
| `/platform`                            | Redirected                    | `/product`       | Permanent (308) |
| `/getearlyaccess`                      | Redirected                    | `/early-access`  | Permanent (308) |
| `/privacypolicy`                       | Redirected                    | `/legal/privacy` | Permanent (308) |
| `/termsofservice`                      | Redirected                    | `/legal/terms`   | Permanent (308) |
| `/cookiepolicy`                        | Redirected                    | `/legal/cookies` | Permanent (308) |
| `/eula`                                | Redirected                    | `/legal/terms`   | Temporary (307) |
| `/simulator`                           | Redirected                    | `/product`       | Temporary (307) |
| `/sample-report`                       | Redirected                    | `/product`       | Temporary (307) |
| `/thanks`                              | Redirected                    | `/early-access`  | Permanent (308) |

**Permanent** tells search engines the page has moved for good and passes its ranking on. **Temporary** is used where the owner still has a decision to make: the three held-back posts may return at their old addresses, and the EULA, simulator and sample report may be kept, rewritten or retired. Once he decides, each temporary redirect either becomes permanent or is removed.

## Extra redirects for likely guesses

| Address             | Goes to          | Type            |
| ------------------- | ---------------- | --------------- |
| `/contact`          | `/early-access`  | Permanent (308) |
| `/get-early-access` | `/early-access`  | Permanent (308) |
| `/privacy`          | `/legal/privacy` | Permanent (308) |
| `/terms`            | `/legal/terms`   | Permanent (308) |
| `/cookies`          | `/legal/cookies` | Permanent (308) |

## Query strings

Today's pricing page links to `/getearlyaccess?plan=design`, `?plan=earlybird` and `?plan=standard`. Redirects keep the query string, and the new form accepts the old values as well as the new ones:

| Old value   | New value (the lead contract's `plan_interest`) |
| ----------- | ----------------------------------------------- |
| `design`    | `design-partner`                                |
| `earlybird` | `early-bird`                                    |
| `standard`  | `standard`                                      |

## Hosts

Not part of this build; recorded so W3 does not forget them. All depend on [ADR-0031](../decisions/ADR-0031-domains.md) (DEC-17), which is open until the owner confirms who controls DNS.

| Host                                        | Plan                                                                                                                                                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stratiqai.ai`                              | The website. Proposed as the main address.                                                                                                                                                          |
| `www.stratiqai.ai`                          | Today's main address. Redirects to `stratiqai.ai`, or the other way round. Which one is canonical is a question for W3; search engines know `www` today, so keeping `www` is the lower-risk choice. |
| `app.stratiqai.ai`                          | The app (proposed).                                                                                                                                                                                 |
| `demo.stratiqai.ai`, `cfodemo.stratiqai.ai` | The old concept previews. Not linked from the new site. Whether they stay online is the owner's call.                                                                                               |

## Where the redirects live

In `apps/web/next.config.ts`, as one table, built in block W2.3.2 and tested by `e2e/web-redirects.spec.ts`. Adding or changing a redirect is a one-line change there and one line in this page.

## Checks before launch (W3.1.4)

- Every address in the first table answers with the status shown.
- No redirect chains: each old address reaches its new one in a single hop.
- The new `sitemap.xml` lists only pages that answer 200 and are meant to be indexed (the DRAFT legal pages are left out until they are final).
- Search console is told about the move.
