# Production checklist (S16) · prepared, not carried out

**Status: prepared on 19–20 Nov 2026. Nothing here has been done.**

Production means real founders' books. It starts only after staging (S15) has passed the back-test and the owner's test.

## S16.1 · Approvals (owner)

- [ ] **Intuit production keys.** The app review has passed. See [`intuit-production-review.md`](intuit-production-review.md).
- [ ] **Stripe live mode**, two separate things with separate keys:
  - the Connect platform profile approved, for one-click read access to founders' accounts;
  - the billing account activated, for charging StratiqAI's clients.
- [ ] **Domain.** `app.stratiqai.ai` pointed at the production app (DEC-17).

## S16.2 · Production environment

- [ ] A **new** Supabase project in the company organisation, on a paid plan: backups on, two-factor required for every staff login. Steps: [`production.md`](production.md) ([ADR-0105](../decisions/ADR-0105-production-database.md)).
- [ ] Every migration applied by CI, never by hand.
- [ ] Production Vercel projects, deployed from a tagged release (`v1.0.0`). Rollback rehearsed once before the first founder.
- [ ] Production keys in Vercel only. No key is shared with local or staging.
- [ ] Monitoring and alerts on, each one tested: errors, sync failures, email failures, AI cost.
- [ ] Supabase auth: sign-ups off, production URLs, Resend SMTP.

## S16.3 · First design partner

- [ ] Admin console: lead → convert → invite.
- [ ] Guided onboarding call. First sync watched live.
- [ ] Numbers checked **with the founder** against their own QuickBooks and Stripe. Every gap explained from `docs/engine/differences.md`.
- [ ] For the first two weeks, check daily: sync log, action items, AI answers and checker failures.
- [ ] Support playbook written: `docs/runbooks/support.md`.

## S16.4 · Launch measures

- [ ] Admin page showing: time from invite to first numbers, checker pass rate, sync success rate, "came back without an email".
- [ ] V1 launch note and CHANGELOG entry. Plan for V1.1 from the feedback.

## Go / no-go, the morning of launch

| Check                                                      | Must be                                 |
| ---------------------------------------------------------- | --------------------------------------- |
| Golden tests vs the signed answer key                      | 100%                                    |
| RLS matrix tests                                           | All pass                                |
| Backup restore drill                                       | Done on staging within the last 30 days |
| Secret scan of the repo and of the Vercel variables        | Clean                                   |
| Owner's sign-off on the answer key, legal pages and prices | Signed                                  |
| A named person on call for the first sync                  | Named                                   |
