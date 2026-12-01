# The app's speed budget (S9.5.4)

Set in S9 piece F. Arnav, 1 Dec 2026, multiple choice: **"Under 2.5 seconds (Recommended)"**. Each of the app's pages shows its main numbers within 2.5 s on a normal laptop, with two years of numbers, checked on a production build.

## The budget

| What                                            | Budget             | Why                                                                                                                      |
| ----------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Largest paint (the main numbers on screen)      | **2.5 s** or less  | Arnav's choice; Google's "good" line                                                                                     |
| Layout shift (things jumping as the page loads) | **0.1** or less    | Same line as the website (`docs/website/seo.md`)                                                                         |
| Compressed JavaScript on first load             | **700 KB** or less | Not part of Arnav's choice: a "don't grow" guard over what was measured. Every page shares the shell, with Nova's 3D orb |

Checked by `e2e/app-speed.spec.ts` on the `/design/real-run` pages: Sample Co, the practice company's 24 months of rows plus the 24-month forecast. No sign-in, no database. Browser tests are out of CI since 30 Nov 2026, so it runs locally (and in Arnav's "Test it yourself" list):

```
pnpm --filter @stratiq/app build
pnpm --filter @stratiq/app start
E2E_APP_PROD=1 pnpm exec playwright test e2e/app-speed.spec.ts
```

Without `E2E_APP_PROD=1` (against the dev server) only the layout shift is checked.

## Measured

1 Dec 2026, production build of `244b5d6` (`s9-f-quality`), 1440×900, best of two runs after a warm-up, on Arnav's laptop.

| Page              | Largest paint | Same, processor slowed 4× | Layout shift | Compressed JS |
| ----------------- | ------------- | ------------------------- | ------------ | ------------- |
| Home (`command`)  | 76 ms         | 276 ms                    | 0.037        | 627 KB        |
| Cash Forecast     | 356 ms        | 308 ms                    | 0.003        | 627 KB        |
| Health Check      | 344 ms        | 208 ms                    | 0.011        | 627 KB        |
| Revenue           | 352 ms        | 288 ms                    | 0.001        | 627 KB        |
| Spending          | 352 ms        | 256 ms                    | 0.026        | 627 KB        |
| Alerts            | 48 ms         | 188 ms                    | 0.001        | 627 KB        |
| Decision Lab      | 352 ms        | 180 ms                    | 0.001        | 627 KB        |
| Memory            | 340 ms        | 172 ms                    | 0.001        | 627 KB        |
| Board Report      | 48 ms         | 192 ms                    | 0.001        | 627 KB        |
| Connections       | 352 ms        | 208 ms                    | 0.03         | 627 KB        |
| Rows (full table) | 44 ms         | 168 ms                    | 0.001        | 627 KB        |

Every page is well inside the budget. The layout shift column is the worse of the two runs.

## When it fails

- Paint over 2.5 s: find what the page waits on (a large chart, a slow read) before raising anything. The budget is Arnav's; it changes only on his word.
- Script over 700 KB: say which page grew and why; raise the guard here with the reason, as the website does for its Home page.
