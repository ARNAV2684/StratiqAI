# Website lane · status

Back to the [sprints index](../README.md) · plan: [website lane](../../plan/07-website-lane.md) · docs: [`docs/website/`](../../website/README.md).

The lane's own status page for the overnight run of 19–20 Nov 2026. `PROGRESS.md` is the main session's; this page is where the website lane keeps its place.

## W1 · Story and structure

Branch `w1-story`, one pull request "W1 · Website story". Everything is **draft, awaiting Arnav's approval**.

| Block                                  | State                                                                                                                         | Where                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| W1.1.1 · Message hierarchy             | Done (draft)                                                                                                                  | [message.md](../../website/message.md)                       |
| W1.1.2 · Claims audit                  | Done (draft)                                                                                                                  | [claims-audit.md](../../website/claims-audit.md)             |
| W1.1.3 · Owner reviews the claims list | **Blocked:** needs the owner (20 Nov call)                                                                                    | [Questions](../../website/README.md#questions-for-the-owner) |
| W1.1.4 · Tone                          | Done (draft)                                                                                                                  | [tone.md](../../website/tone.md)                             |
| W1.2.1 · DEC-04 code or Framer         | Done: already decided in [ADR-0018](../../decisions/ADR-0018-website-in-code.md) (provisional), linked from the website index | [README](../../website/README.md#decisions)                  |
| W1.2.2 · Site map                      | Done (draft)                                                                                                                  | [site-map.md](../../website/site-map.md)                     |
| W1.2.3 · URL plan                      | Done (draft)                                                                                                                  | [url-plan.md](../../website/url-plan.md)                     |
| W1.2.4 · DEC-17 domains                | **Blocked:** needs the owner (who controls DNS). [ADR-0031](../../decisions/ADR-0031-domains.md) stays open                   | [Questions](../../website/README.md#domains-w124-dec-17)     |
| W1.3.1 · Home wireframe                | Done (draft)                                                                                                                  | [wireframes.md](../../website/wireframes.md)                 |
| W1.3.2 · Other wireframes              | Done (draft)                                                                                                                  | [wireframes.md](../../website/wireframes.md)                 |
| W1.3.3 · Visual direction              | Done (draft)                                                                                                                  | [visual-direction.md](../../website/visual-direction.md)     |
| W1.3.4 · SEO baseline                  | Done (draft)                                                                                                                  | [seo.md](../../website/seo.md)                               |

## Decisions taken in W1 (all provisional: decided autonomously 19–20 Nov; Arnav to confirm)

None of these needed a new ADR; each follows a plan recommendation or the honesty rule.

1. **Headline:** "An AI CFO that knows your numbers and remembers your decisions." The owner's customer line and pitch line are used word for word beneath it.
2. **No statistics, logo walls, founder credentials, waitlist count, spot counters or dates** on the new site until the owner supplies proof ([claims audit](../../website/claims-audit.md)).
3. **SOC 2 wording:** "We are building to SOC 2 controls. We are not certified yet." No date.
4. **Addresses:** `/how-it-works`, `/product`, `/security`, `/pricing`, `/about`, `/blog`, `/early-access`, `/legal/privacy`, `/legal/terms`, `/legal/cookies`. No separate contact page.
5. **Redirects:** permanent for renamed pages; temporary where the owner still has a call to make (EULA, simulator, sample report, the three held-back posts).
6. **Blog:** all seven posts are saved; four are published and three are held back because they describe features that are not in version 1.
7. **Wordmark in type,** not the old gold hexagon logo.
8. **Contact address:** `hello@stratiqai.ai` as a placeholder in one setting, pending the owner.
9. **The speed and accessibility budget** in [seo.md](../../website/seo.md#speed-and-accessibility-budget) is what W2.4.1 tests.

## How to demo W1

Read [`docs/website/README.md`](../../website/README.md) and follow the links. There is nothing to run.
