# Website launch checklist (W3) · prepared, not carried out

**Status: prepared on 19–20 Nov 2026. Nothing here has been done. No DNS, domain or Framer change was made.**

The new site in `apps/web` replaces the Framer site at stratiqai.ai. Links and search ranking are kept.

## Before the day

- [ ] **Owner approves the final site** (W3.1.1): message, claims, pricing, legal pages.
- [ ] The claims audit in `docs/website/claims-audit.md` is agreed with the owner.
- [ ] Legal pages hold the owner-approved text, not the draft placeholders.
- [ ] The early-access form works end to end in production: lead in the admin console, team email, automatic reply.
- [ ] Every old URL has a redirect, from `docs/website/url-plan.md`.
- [ ] Blog posts migrated with their old URLs.
- [ ] Speed and accessibility scores meet the budget in `docs/website/seo.md`.

## The switch

| Step                                                                            | Who   | Notes                                       |
| ------------------------------------------------------------------------------- | ----- | ------------------------------------------- |
| Deploy `apps/web` to production on Vercel                                       | Arnav | Check it on the Vercel preview domain first |
| Add `stratiqai.ai` and `www.stratiqai.ai` to the Vercel project                 | Arnav | Vercel shows the DNS records to set         |
| Lower the DNS TTL to 300 seconds, a day before                                  | Owner | So a rollback is fast                       |
| Switch DNS from Framer to Vercel, at a quiet hour                               | Owner | Keep a note of the old records              |
| Check: home, every page, the form, 10 old URLs, the sitemap, the social preview | Arnav | Within 15 minutes of the switch             |

## Rollback

Put the old DNS records back. With a 300-second TTL the Framer site returns within minutes. The Framer site stays untouched until Arnav says to archive it.

## After

- [ ] Search console: add the property, submit the sitemap, watch for crawl errors for two weeks.
- [ ] Framer site archived, not deleted (W3.1.5).
- [ ] `docs/runbooks/website.md` written: how to edit pages and posts, deploy and roll back (W3.1.6).
