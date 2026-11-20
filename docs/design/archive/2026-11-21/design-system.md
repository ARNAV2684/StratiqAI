# Design system v1

Back to the [design index](../../README.md).

> **Provisional.** This design was produced autonomously on 19–20 Nov 2026 so the build could continue. It is waiting for Arnav's vision session (S2.1.1) and the first-look test (S2.6.2). Every visual choice lives in design tokens, so it can be restyled quickly.

The design system lives in `packages/ui` (`@stratiq/ui`). See every component and state in the gallery:

```
pnpm --filter @stratiq/app exec next dev --port 3110
# then open http://localhost:3110/design
```

## The rules

1. **Every visual choice is a token.** Colours, type sizes, spacing, radius, shadows and motion are CSS variables in `packages/ui/src/tokens.css`, named in the typed map `packages/ui/src/tokens.ts`. The component styles in `styles.css` hold no raw colour; a test fails if one appears.
2. **Components never calculate.** They receive finished values from a saved engine run. `format.ts` only turns a value into text (money, percent, month). Charts only turn a value into a position.
3. **Plain English first.** `MetricCard` takes the plain label first and the technical term second. `Explain` shows the plain line, then the term, then the maths on request.
4. **Our own look.** No colour, logo, font or icon comes from Stripe or QuickBooks. The one later exception is Intuit's official "Connect to QuickBooks" button; `ConnectButton` is neutral for now and carries a TODO.
5. **Accessible by default.** Keyboard, visible focus rings, labels, AA contrast. Colour is never the only signal. Charts carry the same data as a table for screen readers.
6. **Apps import from `@stratiq/ui`,** never from the primitive libraries directly ([ADR-0019](../../../decisions/ADR-0019-ui-building-blocks.md)).

## How to restyle the whole app

Change the values in `packages/ui/src/tokens.css`. Nothing else holds a colour or a size. Then look at `/design` and `/prototype`. If you add or rename a token, update `tokens.ts` too; `tokens.test.ts` checks the two agree.

The stylesheet arrives with the tokens: `tokens.css` imports `styles.css`, and the app's `globals.css` already imports `@stratiq/ui/tokens.css`. No app file needed to change.

## Tokens (S2.4.1)

| Group     | Examples                                                                                 |
| --------- | ---------------------------------------------------------------------------------------- |
| Colour    | `--sq-color-bg`, `-surface`, `-text`, `-text-muted`, `-border`, `-accent`, `-focus`      |
| Meaning   | `--sq-color-good`, `-warn`, `-bad`, `-info`, `-practice`, each with a `-soft` background |
| Charts    | `--sq-chart-1` … `-5`, `-band`, `-low-confidence`, `-grid`, `-axis`, `-zero`, `-custom`  |
| Type      | `--sq-font-sans`, `-mono`; `--sq-text-xs` … `-3xl`; weights and line heights             |
| Spacing   | `--sq-space-1` … `-12` (4px steps)                                                       |
| Radius    | `--sq-radius-sm`, `--sq-radius`, `-lg`, `-full`                                          |
| Elevation | `--sq-shadow-1` … `-3`                                                                   |
| Motion    | `--sq-motion-fast`, `-normal`, `-slow`, `--sq-ease`; all zero under reduced motion       |
| Layout    | sidebar width, top-bar height, content width, drawer width, tap target, privacy blur     |

The palette is warm paper, ink and a petrol accent. Dark mode is not built; the token names are ready for it.

## Components

| Block  | Group   | Components                                                                                                                                                        |
| ------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S2.4.2 | Layout  | `AppShell` (sidebar, top bar, banner slot, mobile drawer), `SearchBox`, `IconButton`, `PageHeader`, `Page`, `Grid`, `Card`, `Stack`                               |
| S2.4.3 | Data    | `MetricCard`, `Sparkline`, `LineChart`, `AreaChart`, `BarChart`, `ForecastChart`, `DataTable`, `StatusPill`, `Chip`, `DrillDownDrawer`                            |
| S2.4.4 | Inputs  | `Button`, `TextField`, `TextArea`, `Select`, `Checkbox`, `Toggle`, `Slider`, `Tabs`, `Stepper`, `DateRangePicker`, `ConnectButton`                                |
| S2.4.5 | States  | `EmptyState`, `Skeleton`, `ErrorState`, `ToastProvider` / `useToast`, `Banner`, `PrivacyProvider` / `PrivacyToggle` / `Num`                                       |
| S2.4.6 | Explain | `Explain`: term, plain-English line, "Show the maths", "Ask about this"                                                                                           |
| —      | Helpers | `format.ts` (`formatMoney`, `formatPercent`, `formatMonth`, `formatDate`, `formatMonthsCount`, `formatCount`), `brand.ts` (`AI_CFO_NAME`, `PRODUCT_NAME`), `Icon` |

Notes for whoever builds screens:

- **`AppShell`** takes `renderLink` so the app can pass `next/link`. Under 768px the sidebar becomes a drawer behind a menu button. It has a "Skip to content" link.
- **`MetricCard`**: pass `comparison` only when "Compare to previous period" is on. `tone` says whether the change is good news (burn going up is bad). `headline` is for projected runway.
- **`ForecastChart`**: Base line inside the Best/Worst band, shading from month 13 (`lowConfidenceFrom`), a marked zero line, an optional `custom` line (chart only, by engine rule) and optional `history`.
- **`DataTable`**: search, filter chips, sorting, CSV export of the filtered rows (raw values) and paging. Number columns set `numeric`.
- **`DrillDownDrawer`**: Esc closes, focus stays inside, focus returns to the control that opened it; full screen on a phone.
- **Privacy**: wrap every number in `<Num>`. `PrivacyProvider` blurs every marked element, including inside drawers, and hides it from screen readers.
- **`DateRangePicker`**: presets "Last 3 months", "Last 6 months", "Last 12 months", "Year to date", "All time", plus the "Compare to previous period" switch. It returns a preset id; the app turns that into dates.
- **Dependencies**: Radix `react-dialog` and `react-tabs` only. Charts are our own SVG.

## Accessibility pass (S2.4.7)

- Automated: `e2e/design-gallery.spec.ts` runs axe (WCAG 2.1 A and AA) on the gallery and on the open drawer, and must find nothing.
- Keyboard: the same spec tabs to the skip link, checks focus stays in the drawer and returns to its opener.
- Unit tests: `packages/ui/src/*.test.ts(x)` (Vitest + Testing Library) cover behaviour, labels and states.
- Checked by hand: focus rings on every control, 44px tap targets on main controls, text contrast of every tone on its background.
- Not yet covered: a screen-reader walk-through with a real reader, and dark mode. Both are listed for S9.5.3.

Run the checks:

```
pnpm --filter @stratiq/ui test
E2E_APP_PORT=3110 E2E_WEB_PORT=3111 pnpm exec playwright test e2e/design-
```
