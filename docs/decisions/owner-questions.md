# Questions for the owner

For the call on **Friday 20 Nov 2026**. The list comes from [plan section 9](../plan/README.md#9-questions-for-the-owner-friday-20-nov-call). This file covers block S0.3.3, which is **blocked: needs the owner**. When an answer comes in, record it here and update the linked ADR.

Back to the [decisions index](README.md).

**Updated at the end of stabilization (ST7, 19 Nov 2026):** each "Default meanwhile" below says where things stand now. Questions 7 and 10 are now Arnav's decisions to tell the owner about, not to ask.

## 1. Plans, prices and design-partner discounts for V1 billing; is a card required?

- **Related:** DEC-16 · [ADR-0030](ADR-0030-plans-and-prices.md)
- **Status: not yet asked**
- **Default meanwhile:** Design Partner $260, Early Bird $280, Standard $400 per month; card optional at onboarding. Marked "awaiting owner sign-off". Since ST6 the website **hides the prices** and shows only the plans until he agrees them.

## 2. Domain and DNS: who controls stratiqai.ai, and can we add app.stratiqai.ai? Who owns the Framer site?

- **Related:** DEC-17 · [ADR-0031](ADR-0031-domains.md)
- **Status: not yet asked**
- **Default meanwhile:** Plan for stratiqai.ai (site) and app.stratiqai.ai (app). No DNS changes; locally the site is on port 3001 and the app on port 3000. The Framer site is left alone.

## 3. Intuit developer account and production app review: company details, who signs, start now.

- **Related:** blocks S0.2.4–S0.2.5 (no DEC)
- **Status: not yet asked**
- **Default meanwhile:** The QuickBooks connector is built against fixtures shaped like Intuit's documented responses and waits on `parked/s6-s7-connectors` until S7. Live tests are blocked until `INTUIT_CLIENT_ID` and `INTUIT_CLIENT_SECRET` are filled in. Intuit's newer webhook format also needs checking on a real sandbox delivery.

## 4. Stripe platform (Connect) profile for one-click Stripe: business details and approval.

- **Related:** DEC-08 · [ADR-0022](ADR-0022-stripe-one-click-method.md)
- **Status: not yet asked**
- **Default meanwhile:** The Connect OAuth flow is built behind a flag and waits on `parked/s6-s7-connectors` until S6. The connector reads the sandbox with `STRIPE_DATA_SANDBOX_KEY` through the same credentials interface.

## 5. Company-owned accounts (his Q22) vs the repo on Arnav's account: agree the handover.

- **Related:** DEC-19 · [ADR-0033](ADR-0033-cloud-account-ownership.md)
- **Status: not yet asked**
- **Default meanwhile:** The repo and the staging Supabase project stay on Arnav's account. No company-side accounts are created.

## 6. When will he sign off the practice company's answer key? (his Q19)

- **Related:** block S5.4 (no DEC)
- **Status: not yet asked**
- **Default meanwhile:** The answer key is built and used for the golden tests, marked "awaiting owner sign-off".

## 7. Website claims to drop or fix: SOC 2 dates (Q3 2026 vs Q3 2027), Plaid / Google Sheets / Excel, Risk Radar, "50+ founders", "V1 launches August 2026".

- **Related:** W1 · [ADR-0018](ADR-0018-website-in-code.md)
- **Status: not yet asked**
- **Default meanwhile:** Arnav approved the claims audit as a working baseline in ST6 (W1.1.2). The site makes none of these claims. The rows marked "owner" in [the audit](../website/claims-audit.md) stay off the site until he reviews them (#108): the unsourced statistics, lifetime price promises, "cancel anytime", the reply time, the design-partner perks, the team email address, the EULA, the Medium link, and three held-back blog posts.

## 8. The AI CFO's name and voice; he answered Nova in V1.5, and Arnav keeps the AI CFO in V1.

- **Related:** DEC-15 · [ADR-0029](ADR-0029-ai-cfo-name-and-voice.md) · [ADR-0037](ADR-0037-the-ai-cfo-is-called-nova.md)
- **Status: not yet asked**
- **Default meanwhile:** **Arnav named it Nova on 20 Nov 2026** (L17, ADR-0037), and the app is built from his Nova frontend (ADR-0035). Tell the owner, and ask about voice. The screens switch from "AI CFO" to "Nova" in S2; the name is one config value. Voice comes after V1 unless Arnav decides otherwise in S2.

## 9. Legal: privacy policy and terms (NeuraCraft LLC), the new subprocessors list, a DPA for design partners.

- **Related:** S14 (block S14.4; no DEC)
- **Status: not yet asked**
- **Default meanwhile:** The legal pages are built and marked "awaiting owner sign-off".

## 10. The open Metric Source Map items.

- **Related:** DEC-20 · [ADR-0034](ADR-0034-metric-source-map-open-items.md)
- **Status: not yet asked**
- **Default meanwhile:** **Decided by Arnav in ST4** (ADR-0041 to ADR-0059; ADR-0034 closed). Tell the owner what was decided, especially: uncollectible invoices count in MRR while the subscription is active, and Best and Worst say in plain English when a rate comes from full history.

## 11. Who is the first design partner, and what is their stack? 2 of 3 signed LOIs are India-based on Razorpay, which is after V1.

- **Related:** S16 (no DEC)
- **Status: not yet asked**
- **Default meanwhile:** V1 assumes a company on QuickBooks and Stripe, in USD only. Razorpay and India stay out of V1.
