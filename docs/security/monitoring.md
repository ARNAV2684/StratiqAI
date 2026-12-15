# Error monitoring: what reaches Sentry

Security sprint SEC1.F. Sentry ([ADR-0028](../decisions/ADR-0028-error-monitoring.md)) is switched on by setting `SENTRY_DSN`. While it is empty, nothing is sent. Sentry is a subprocessor, so no financial data, email or key may reach it.

## What is sent

`apps/app/src/lib/monitoring.ts`, for every server error (`instrumentation.ts`) and the few errors the app reports itself:

| Field                                       | Sent                                                                                                                                                                                                                             |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Error type                                  | As is (`TypeError`, `PostgrestError` …)                                                                                                                                                                                          |
| Error message                               | **Scrubbed** (`scrubText`): keys and tokens become `[secret]`, emails become `[email]`, amounts become `[amount]` (a currency sign, grouped digits, decimals or any four digits in a row), and the text is cut to 300 characters |
| Tags                                        | Keys that suggest money or personal data (amount, balance, cash, revenue, email, name, token …) are **dropped**; the other values are scrubbed the same way; a `path` loses its query string (OAuth codes and states)            |
| Stack, request body, cookies, headers, user | **Never sent**                                                                                                                                                                                                                   |

Long identifiers (32 characters or more, UUIDs included) are scrubbed too, so a company's ID doesn't reach Sentry. Use the time and the path to find the matching server log.

Tests: `apps/app/src/lib/monitoring.test.ts` ("error monitoring sends no financial data, emails or tokens").

## Switching it on

1. A person creates the Sentry organisation and a project for the app (company-owned, MFA on), and adds Sentry to the subprocessors list.
2. Set `SENTRY_DSN` in the environment (Vercel for deployed apps; `.env.local` to try it locally).
3. Trigger a test error and check in Sentry that its message has no amount, email or key.
