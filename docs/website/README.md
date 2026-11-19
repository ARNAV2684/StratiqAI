# Website

Message, claims audit, site map, wireframes and SEO baseline for the main website (lane W). The site itself is built in [`apps/web`](../../apps/web).

Back to the [docs index](../README.md).

**Status of everything in this folder: working baseline.** The W1 pages were written on 19–20 Nov 2026 by the overnight run, without Arnav or the owner. Arnav approved them on 19 Nov (stabilization ST6) as the starting point, and reviews the whole site again when the master plan resumes. The owner's claims review (W1.1.3) and prices (DEC-16) are still open. Anything Arnav or the owner changes here is then changed in the site.

## Contents

| File                                       | Block          | What it is                                                                                                                                 |
| ------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [message.md](message.md)                   | W1.1.1         | The message hierarchy: who it is for, what it is, the four proof points, what we never say                                                 |
| [claims-audit.md](claims-audit.md)         | W1.1.2         | Every claim on today's site with keep, change or drop, and why                                                                             |
| [tone.md](tone.md)                         | W1.1.4         | How the site sounds: plain English first, confident and calm, no hype words                                                                |
| [site-map.md](site-map.md)                 | W1.2.2         | The pages, the navigation and how a visitor moves between them                                                                             |
| [url-plan.md](url-plan.md)                 | W1.2.3         | The new addresses and the redirect table for every old one                                                                                 |
| [wireframes.md](wireframes.md)             | W1.3.1, W1.3.2 | Text wireframes for every page, section by section                                                                                         |
| [visual-direction.md](visual-direction.md) | W1.3.3         | The look, shared with the app's design tokens                                                                                              |
| [seo.md](seo.md)                           | W1.3.4         | Titles, descriptions, social images, the analytics plan, and the speed and accessibility budget                                            |
| [reference-cfo-ai.md](reference-cfo-ai.md) | —              | Ideas from a competitor's home page (cfo.ai) that fit version 1, for Arnav's review when the master plan resumes. Nothing built            |
| [build-notes.md](build-notes.md)           | W2             | How the site in `apps/web` is put together: where pages, plans, posts and redirects live, how to run and test it, and what is not finished |

## Decisions

| Decision                                                            | Block            | Where it is recorded                                   | State                                                             |
| ------------------------------------------------------------------- | ---------------- | ------------------------------------------------------ | ----------------------------------------------------------------- |
| DEC-04: rebuild the website in code, in this repo                   | W1.2.1           | [ADR-0018](../decisions/ADR-0018-website-in-code.md)   | Accepted by Arnav, 19 Nov 2026 (ST6).                             |
| DEC-17: `stratiqai.ai` for the site, `app.stratiqai.ai` for the app | W1.2.4           | [ADR-0031](../decisions/ADR-0031-domains.md)           | Open; needs the owner (who controls DNS). **Blocked.**            |
| DEC-16: plans and prices                                            | (W2.1.5 uses it) | [ADR-0030](../decisions/ADR-0030-plans-and-prices.md)  | Provisional; awaiting the owner. Prices hidden on the site (ST6). |
| DEC-13: analytics                                                   | (W1.3.4 uses it) | [ADR-0027](../decisions/ADR-0027-product-analytics.md) | Accepted (ST1). Off until a key is set.                           |

Decisions the website lane took on its own on 19–20 Nov are listed in the lane's status page, [`docs/sprints/archive/lanes/website.md`](../sprints/archive/lanes/website.md). Arnav reviews them in stabilization ST6. None needed a new ADR.

## Blocked blocks

| Block                                  | What is missing                                                                 | Who unblocks it                             |
| -------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------- |
| W1.1.3 · Owner reviews the claims list | The owner's answers to the questions below                                      | Anshuman, on the 20 Nov call, through Arnav |
| W1.2.4 · DEC-17 domains                | Who controls DNS for stratiqai.ai, and whether `app.stratiqai.ai` can be added  | Anshuman                                    |
| W2.1.6 · Legal pages                   | The real privacy policy, terms and cookie policy for the rebuild (plan S14.4.4) | Anshuman, with legal advice                 |

## Questions for the owner

For the call on Friday 20 Nov (they expand question 7, and touch questions 1, 2 and 9, of the plan's list). Until each is answered the new site stays silent on that point.

### Claims (W1.1.3)

1. **The three statistics** on today's home page (21% of US GDP, 90% of startups fail, 29% fail from financial mismanagement) and the **82%** in the Cash Flow Score post: what is the source of each? Without a source they stay off the site.
2. **"Join 50+ founders already on the waitlist":** is there a real count, and where is the list (the old form wrote to Airtable)? Should those leads be brought into the new admin console?
3. **Startup-programme logos** (Claude for Startups, ElevenLabs startup grants): is StratiqAI a current member of each, and do we have permission to show the logos?
4. **Founder credentials and the press logos** (12+ years, 20+ startups advised, Kellogg MBA; Forbes, FastCompany, Entrepreneur, Benzinga, Investing.com, CFO Leadership Council, World Economic Forum): do you want them on the About page? If so, the exact wording, and a link to each article. They are contributor articles, so they would be shown as "writing by the founder", not as press coverage.
5. **SOC 2:** the site will say "We are building to SOC 2 controls. We are not certified yet." with no date. Is an audit booked? If not, this wording stays.
6. **Design Partner promises:** today's page promises direct access to the founder, weekly check-ins, a name in the "founding story" and "35% off forever". Which of these do you stand behind? Is "our first Design Partner cohort is filled" true?
7. **Price promises:** "price never increases as long as you stay subscribed", annual billing, "cancel anytime". Each is a contract term. Which are real?
8. **Reply time:** today's form promises a personal reply "within 48 hours". Can the team keep that? The draft says only "a person from our team will reply by email".
9. **The three held-back blog posts** (`ai-native-finance-tools`, `cash-flow-score`, `smart-funding-ai-capital-stack`): edit them to match version 1, or retire them? The first is built around a phone line "powered by Twilio".
10. **The two demo sites** (`demo.stratiqai.ai`, `cfodemo.stratiqai.ai`) and the Decision Simulator and sample-report pages: the new site does not link to them. Should they stay online?

### Contact and company details

11. **Public contact address.** Today's "Book a call" link goes to a personal address. The draft site uses `hello@stratiqai.ai` as a placeholder (one setting, `NEXT_PUBLIC_CONTACT_EMAIL`). Which address should it be, and does that mailbox exist?
12. **Legal entity line:** "NeuraCraft LLC, Chicago, Illinois". Is that the exact registered name and place? Is a postal address needed in the footer or the privacy policy?
13. **Social links:** the LinkedIn company page is kept. Today's footer also has a Medium link; which account is it, and should it stay?

### Domains (W1.2.4, DEC-17)

14. Who controls DNS for `stratiqai.ai` (the brand notes mention GoDaddy), and who owns the Framer account?
15. Can `app.stratiqai.ai` be added for the app?
16. Should the website's main address be `stratiqai.ai` or `www.stratiqai.ai`? Search engines know `www` today.

### Legal (W2.1.6, plan S14.4.4)

17. Who writes the new privacy policy, terms of service and cookie policy? The rebuild uses different vendors from the old site, so the old text cannot be copied across. The site has three clearly marked DRAFT placeholder pages until then.
18. Is the separate EULA still needed, or is it folded into the terms?
