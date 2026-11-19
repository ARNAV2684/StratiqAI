# Lead form contract · `POST /api/leads`

The backend of the website's early-access form (S3.3). Shared by the website lane (W2) and the accounts lane. Back to the [API index](README.md).

## Who calls it

The website never calls this from the browser. Its own route, `apps/web/src/app/api/early-access/route.ts`, forwards the form to the app server to server, so no CORS is needed.

```
POST {APP_URL}/api/leads
content-type: application/json
x-sq-visitor-ip: <the visitor's address>
x-sq-visitor-ts: <now, in milliseconds>
x-sq-visitor-sig: <hex HMAC-SHA256 of "{ts}.{ip}" with LEADS_FORWARD_SECRET>
```

**The visitor's address is passed on signed** (stabilization ST3). The rate limit is per visitor, so the app needs the visitor's address and not the website server's. A plain `x-forwarded-for` can be made up by anyone who calls the endpoint directly, so the app ignores it for the rate limit. Instead, the website signs the address with `LEADS_FORWARD_SECRET`, a secret both servers share. The app trusts the address only when the signature is right and less than 5 minutes old. Otherwise it uses the address of whoever is calling.

- Signing: `apps/web/src/lib/visitor-signature.ts`. Checking: `apps/app/src/lib/leads/visitor.ts`. Keep the two in step.
- `pnpm setup:env` creates a local secret. Staging and production each need their own, set in **both** projects.

## Body

| Field           | Type    | Rule                                                                                                        |
| --------------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `name`          | string  | required, 2–120 characters                                                                                  |
| `work_email`    | string  | required, a valid email (stored lower-case)                                                                 |
| `company`       | string  | required, 1–160 characters                                                                                  |
| `stage`         | string  | required: `pre-seed`, `seed`, `series-a`, `series-b-plus` or `other`                                        |
| `heard_from`    | string  | optional, up to 200 characters                                                                              |
| `challenge`     | string  | optional, up to 2,000 characters                                                                            |
| `loi_interest`  | boolean | optional, default `false`                                                                                   |
| `plan_interest` | string  | optional: `design-partner`, `early-bird` or `standard`                                                      |
| `website`       | string  | honeypot: must be empty or absent                                                                           |
| `started_at`    | number  | required: when the form was first shown, in milliseconds since 1970 (`Date.now()` in the visitor's browser) |

Text is trimmed before it is checked. Unknown fields are ignored. The body may be 20,000 characters at most.

## Answers

| Status | Body                                                                  | When                                                                                                                                                     |
| ------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `201`  | `{"ok":true}`                                                         | The lead was stored. **Also** for a bot (honeypot filled, or submitted in under 2 seconds): nothing is stored or sent, and the bot can't tell            |
| `400`  | `{"ok":false,"errors":{"field":"message"}}`                           | Validation failed. One plain-English message per field, ready to show under the input. A body that isn't a JSON object answers `{"errors":{"body":"…"}}` |
| `429`  | `{"ok":false,"error":"Too many requests"}`                            | More than 5 requests in 10 minutes from one visitor's address. The `retry-after` header says how many seconds to wait                                    |
| `500`  | `{"ok":false,"error":"Something went wrong. Try again in a minute."}` | The lead could not be stored                                                                                                                             |

Example `400`:

```json
{
  "ok": false,
  "errors": { "work_email": "Enter a valid email address", "stage": "Choose your company stage" }
}
```

## What happens on a `201`

1. The lead is stored in `public.leads` with status `new`. The insert is written to the audit log with the visitor's address.
2. The team inbox (`TEAM_INBOX`) gets "New early-access request: {name} at {company}", with every answer and a link to the lead in the admin console (`/admin/leads/{id}`). Reply-to is the lead's email.
3. The lead gets "Thanks for your interest in StratiqAI".

If an email can't be sent, the lead is still stored and the answer is still `201`.

## Order of checks

Rate limit per address → JSON and validation → honeypot and timing → **limit per work email** (3 a day; over it, the answer is still `201` but nothing is stored or sent, so the thank-you email can't be used to flood someone's inbox) → store → emails. A request that fails validation still counts towards the rate limit.

## Where the code is

| What                                                          | File                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------------------- |
| Route                                                         | `apps/app/src/app/api/leads/route.ts`                            |
| Validation and the bot check                                  | `apps/app/src/lib/leads/schema.ts`                               |
| The steps, without HTTP                                       | `apps/app/src/lib/leads/handle.ts`                               |
| Rate limiter (an interface; in-memory for one server process) | `apps/app/src/lib/rate-limit.ts`                                 |
| Email templates                                               | `packages/email/src/templates/`                                  |
| Tests                                                         | `apps/app/src/lib/leads/handle.test.ts`, `e2e/app-leads.spec.ts` |

## Limits to know about

- The in-memory rate limiter counts per server process. When the app runs on several instances, swap in a shared store behind the same `RateLimiter` interface.
- The same person submitting twice makes two leads. The team sees both.
