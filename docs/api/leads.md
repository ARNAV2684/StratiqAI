# Lead form contract · `POST /api/leads`

The website's early-access form sends leads to the app through this endpoint. Back to the [API index](README.md).

**Status:** the contract is agreed. The website side (W2) is built. The app side, `POST /api/leads`, is block S3.3.1. Its code waits in PR #367 and is finished in stabilization ST3. Moved here on 19 Nov 2026 from the retired `docs/plan/lanes.md`.

## Who calls it

The website never calls this from the browser. Its own route, `apps/web/src/app/api/early-access/route.ts`, forwards the form to the app server to server, so no CORS is needed.

```
POST {APP_URL}/api/leads
content-type: application/json
```

## Body

| Field           | Type    | Rule                                                                                         |
| --------------- | ------- | -------------------------------------------------------------------------------------------- |
| `name`          | string  | required, 2–120 characters                                                                   |
| `work_email`    | string  | required, a valid email                                                                      |
| `company`       | string  | required, 1–160 characters                                                                   |
| `stage`         | string  | required: `pre-seed`, `seed`, `series-a`, `series-b-plus` or `other`                         |
| `heard_from`    | string  | optional, up to 200 characters                                                               |
| `challenge`     | string  | optional, up to 2,000 characters                                                             |
| `loi_interest`  | boolean | optional, default false                                                                      |
| `plan_interest` | string  | optional: `design-partner`, `early-bird` or `standard`                                       |
| `website`       | string  | honeypot: must be empty or absent                                                            |
| `started_at`    | number  | when the form was first shown, in milliseconds; a submit under 2 seconds is treated as a bot |

## Answers

| Status | Body                                        | When                                                                         |
| ------ | ------------------------------------------- | ---------------------------------------------------------------------------- |
| `201`  | `{"ok":true}`                               | The lead was stored. Also for a honeypot or timing hit, which stores nothing |
| `400`  | `{"ok":false,"errors":{"field":"message"}}` | Validation failed                                                            |
| `429`  | `{"ok":false,"error":"Too many requests"}`  | Rate limit reached                                                           |
