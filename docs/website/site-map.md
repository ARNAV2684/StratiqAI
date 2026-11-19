# Site map (W1.2.2)

**Status: working baseline.** Arnav approved it on 19 Nov 2026 (stabilization ST6) as the starting point; he reviews it again, with the rest of the site, when the master plan resumes.

Back to the [website index](README.md).

The pages of the new website, what each is for, and how a visitor moves between them. The site lives in `apps/web` ([ADR-0018](../decisions/ADR-0018-website-in-code.md)). Addresses are in the [URL plan](url-plan.md); what is on each page is in the [wireframes](wireframes.md).

## Pages

| Page             | Address             | Its one job                                                           | Main action                             |
| ---------------- | ------------------- | --------------------------------------------------------------------- | --------------------------------------- |
| Home             | `/`                 | Say what StratiqAI is and who it is for, in one screen, then prove it | Get early access                        |
| How it works     | `/how-it-works`     | Walk through the four steps from connecting to the morning email      | Get early access                        |
| Product          | `/product`          | Show what version 1 does, room by room, and what it does not do       | Get early access                        |
| Security         | `/security`         | Answer "is it safe to connect my books?" plainly                      | Get early access                        |
| Pricing          | `/pricing`          | Show the three plans and what every plan includes                     | Get early access (with the plan chosen) |
| About            | `/about`            | Say who is behind StratiqAI and why                                   | Get early access                        |
| Blog             | `/blog`             | List the posts                                                        | Read a post                             |
| Blog post        | `/blog/[slug]`      | One post                                                              | Get early access                        |
| Get early access | `/early-access`     | The form. Also the contact page                                       | Send                                    |
| Privacy policy   | `/legal/privacy`    | Legal (DRAFT until the owner signs off)                               | —                                       |
| Terms of service | `/legal/terms`      | Legal (DRAFT until the owner signs off)                               | —                                       |
| Cookie policy    | `/legal/cookies`    | Legal (DRAFT until the owner signs off)                               | —                                       |
| Not found        | any unknown address | Help a lost visitor back                                              | Go to the home page                     |

Twelve pages plus the not-found page. There is no separate Contact page: one form, one place. "Contact" in the footer points to Get early access, which also shows the team's email address.

## Tree

```
/
├── how-it-works
├── product
├── security
├── pricing
├── about
├── blog
│   └── [slug]            one page per post
├── early-access          the form; also "Contact"
└── legal
    ├── privacy
    ├── terms
    └── cookies
```

Machine pages: `/sitemap.xml`, `/robots.txt`, `/opengraph-image` (the social image), and `/api/early-access` (the form's own server route, which forwards to the app; see the [lead form contract](../api/leads.md)).

## Navigation

**Header (every page):** StratiqAI wordmark (to Home) · How it works · Product · Security · Pricing · Blog · **Get early access** (button).

On a phone the links fold into a "Menu" control; the button stays visible.

**Footer (every page):**

| Product      | Company                       | Legal            |
| ------------ | ----------------------------- | ---------------- |
| How it works | About                         | Privacy policy   |
| Product      | Blog                          | Terms of service |
| Security     | Contact (to Get early access) | Cookie policy    |
| Pricing      | LinkedIn                      |                  |

Below the columns: "© 2026 NeuraCraft LLC, Chicago, Illinois. StratiqAI is a product of NeuraCraft LLC." and the line "StratiqAI is in early access."

About is in the footer, not the header, to keep the header to five links and a button.

## How a visitor moves

1. Lands on **Home** (or a blog post, from search).
2. Wants proof: **How it works** or **Product**.
3. Has the trust question: **Security**.
4. Has the price question: **Pricing**.
5. Every page ends with the same call to action, which leads to **Get early access**.
6. After sending the form, the visitor sees a thank-you message on the same page. The lead appears in the admin console and the team's inbox, and a person replies.

There is no sign-in link on the website in this draft. The app's address is not decided ([ADR-0031](../decisions/ADR-0031-domains.md)); a "Sign in" link is added to the header once it is.

## What is not on the map, and why

| Left out                                                                    | Why                                                              |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Platform (old `/platform`)                                                  | Replaced by Product. It described the old vendor's architecture. |
| Decision Simulator (old `/simulator`), sample report (old `/sample-report`) | Concept previews that are not connected to the product.          |
| Interactive demo and "Meet your AI CFO" links                               | Same. See the [claims audit](claims-audit.md), rows 66 and 67.   |
| EULA (old `/eula`)                                                          | Folded into Terms unless the owner wants it kept apart.          |
| Thank-you page (old `/thanks`)                                              | The form shows its thank-you message in place.                   |
| Chat guide bot                                                              | Dropped.                                                         |
| Customers, case studies, press                                              | Nothing to show yet.                                             |
| Careers, changelog, documentation, status                                   | After version 1.                                                 |
