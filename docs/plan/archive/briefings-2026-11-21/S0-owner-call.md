> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/archive/briefings-2026-11-21/S0-owner-call.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# Owner call with Anshuman · Fri 20 Nov 2026 · what to ask, in simple words

Back to the [S0 briefing](S0.md). The detailed version, with the default we use meanwhile, is the repo's `docs/decisions/owner-questions.md`.

**How to use this page:** go top to bottom. Part 1 is what to tell him. Part 2 is what only he can start, and it is the most urgent. Part 3 is what he decides, and Part 4 is what he signs off. Write his answer under each one, then send me the answers (paste them, or tell me). I record each one as a decision page with his words, and update the plan.

---

## Part 1 · Tell him (no answer needed)

1. **The AI CFO is called Nova.** The app is being built from my own Nova frontend, the one in our YC demo video.
2. **All the open Metric Source Map questions are decided** (19 Nov). Two to mention:
   - an unpaid invoice that Stripe gives up on still counts in MRR while the subscription is active;
   - the Best and Worst cases say in plain English when a growth rate comes from the company's full history.
3. **How we build now:** one step at a time, and nothing is built until I say go.

## Part 2 · Things only he (or the company) can start: the most urgent

4. **QuickBooks (Intuit).** Can you create an Intuit developer account with the company email, make an app, and add a test company (sandbox)? And can you **start Intuit's production review today**? It takes weeks, and real founders can't connect QuickBooks without it. Who signs for the company?
   - *Why:* live QuickBooks (S7) and our first real founder (S16) wait on this.
   - His answer:

5. **Stripe "platform" account.** Can the company open a second Stripe account, in test mode, with **Connect** turned on? It's what lets a founder connect their own Stripe in one click. Stripe asks for business details to approve it.
   - *Why:* live Stripe (S6) waits on this.
   - His answer:

6. **Stripe "billing" account.** Can the company open one more Stripe test account, used only for charging our clients? It must stay separate from the one that reads founders' data.
   - *Why:* billing in onboarding (S4) waits on this.
   - His answer:

7. **Legal papers.** Can NeuraCraft LLC give us a privacy policy and terms of use, approve the list of outside services we use (subprocessors), and a data agreement (DPA) for design partners?
   - *Why:* Intuit's review asks for the privacy policy and terms; we need all of it before real clients (S14).
   - His answer:

## Part 3 · Things he decides

8. **Prices.** Today's plans are Design Partner $260, Early Bird $280 and Standard $400 a month. Are those right? Any discount for design partners? Must a new client give a card during sign-up, or is it optional?
   - *If no answer:* the card stays optional, and the website keeps the prices hidden.
   - His answer:

9. **The web address.** Who controls stratiqai.ai? Can we use app.stratiqai.ai for the app? Who owns the Framer site and its login?
   - *If no answer:* no changes to the domain.
   - His answer:

10. **Who owns the accounts.** Should Supabase, Vercel, Stripe, Intuit and the domain be in the company's name (info@)? The code is on my GitHub: how and when do we hand it over? Is the "StratiqAI" database project in my account OK as our test database for now?
    - *If no answer:* everything stays on my account.
    - His answer:

11. **Website claims.** Can we drop or fix these? The SOC 2 dates (Q3 2026 or Q3 2027?), Plaid / Google Sheets / Excel, Risk Radar, "50+ founders", "V1 launches August 2026". Also, which of these may stay: the statistics with no source, "lifetime" price promises, "cancel anytime", the promised reply time, the design-partner perks, the team email address, the EULA, the Medium link, and three blog posts on hold.
    - *If no answer:* none of them go on the site.
    - His answer:

12. **Nova's voice.** Should Nova talk out loud in V1, like the voice in the YC demo, or later?
    - *If no answer:* voice comes after V1.
    - His answer:

13. **The first real client.** Who is the first company to use V1, and do they use QuickBooks and Stripe? Two of our three signed letters of intent are Indian companies on Razorpay, which V1 doesn't support.
    - *If no answer:* V1 stays QuickBooks + Stripe, US dollars only.
    - His answer:

## Part 4 · Things he signs off

14. **The answer key.** When can you check and sign off the practice company's answer key? It's the list of numbers our engine must match exactly.
    - *Why:* the engine (S8) is tested against it.
    - His answer:

---

**After the call:** send me his answers, and anything new he raised. I'll write each one into the plan, with his words and the date.
