/**
 * Typed token map (S2.4.1). PROVISIONAL: waiting for Arnav's vision session.
 *
 * The values live in tokens.css as CSS variables. This map names every token so that
 * components and charts refer to tokens by name, never by a raw value. A test checks that
 * every name here exists in tokens.css.
 */
export const tokens = {
  color: {
    bg: '--sq-color-bg',
    surface: '--sq-color-surface',
    surfaceSunken: '--sq-color-surface-sunken',
    surfaceRaised: '--sq-color-surface-raised',
    text: '--sq-color-text',
    textMuted: '--sq-color-text-muted',
    textOnAccent: '--sq-color-text-on-accent',
    border: '--sq-color-border',
    borderStrong: '--sq-color-border-strong',
    overlay: '--sq-color-overlay',
    accent: '--sq-color-accent',
    accentHover: '--sq-color-accent-hover',
    accentSoft: '--sq-color-accent-soft',
    focus: '--sq-color-focus',
    good: '--sq-color-good',
    goodSoft: '--sq-color-good-soft',
    warn: '--sq-color-warn',
    warnSoft: '--sq-color-warn-soft',
    bad: '--sq-color-bad',
    badSoft: '--sq-color-bad-soft',
    info: '--sq-color-info',
    infoSoft: '--sq-color-info-soft',
    practice: '--sq-color-practice',
    practiceSoft: '--sq-color-practice-soft',
  },
  chart: {
    series1: '--sq-chart-1',
    series2: '--sq-chart-2',
    series3: '--sq-chart-3',
    series4: '--sq-chart-4',
    series5: '--sq-chart-5',
    band: '--sq-chart-band',
    lowConfidence: '--sq-chart-low-confidence',
    grid: '--sq-chart-grid',
    axis: '--sq-chart-axis',
    zero: '--sq-chart-zero',
    custom: '--sq-chart-custom',
  },
  font: { sans: '--sq-font-sans', mono: '--sq-font-mono' },
  text: {
    xs: '--sq-text-xs',
    sm: '--sq-text-sm',
    md: '--sq-text-md',
    lg: '--sq-text-lg',
    xl: '--sq-text-xl',
    '2xl': '--sq-text-2xl',
    '3xl': '--sq-text-3xl',
  },
  leading: { tight: '--sq-leading-tight', normal: '--sq-leading-normal' },
  weight: { normal: '--sq-weight-normal', medium: '--sq-weight-medium', bold: '--sq-weight-bold' },
  space: {
    1: '--sq-space-1',
    2: '--sq-space-2',
    3: '--sq-space-3',
    4: '--sq-space-4',
    5: '--sq-space-5',
    6: '--sq-space-6',
    8: '--sq-space-8',
    10: '--sq-space-10',
    12: '--sq-space-12',
  },
  radius: { sm: '--sq-radius-sm', md: '--sq-radius', lg: '--sq-radius-lg', full: '--sq-radius-full' },
  shadow: { 1: '--sq-shadow-1', 2: '--sq-shadow-2', 3: '--sq-shadow-3' },
  motion: {
    fast: '--sq-motion-fast',
    normal: '--sq-motion-normal',
    slow: '--sq-motion-slow',
    ease: '--sq-ease',
  },
  layout: {
    sidebarWidth: '--sq-sidebar-width',
    topbarHeight: '--sq-topbar-height',
    contentMax: '--sq-content-max',
    drawerWidth: '--sq-drawer-width',
    tapTarget: '--sq-tap-target',
    privacyBlur: '--sq-privacy-blur',
  },
} as const;

/**
 * The few colour values needed where CSS variables can't be read: the website's social image
 * (next/og) and, later, emails. A test keeps every value equal to tokens.css, so tokens.css stays
 * the one source; change a colour there and the test names this map.
 */
export const staticColors = {
  bg: '#f8f6f2',
  surface: '#ffffff',
  text: '#1d1b19',
  textMuted: '#5c5650',
  border: '#e4dfd7',
  accent: '#12506b',
} as const satisfies Partial<Record<keyof typeof tokens.color, string>>;

export type TokenGroup = keyof typeof tokens;
export type CssVarName = `--sq-${string}`;

/** `cssVar('--sq-color-accent')` → `var(--sq-color-accent)`, for inline SVG fills and strokes. */
export function cssVar(name: CssVarName): string {
  return `var(${name})`;
}

/** Every token name, flat. Used by the gallery and by the test that keeps this map honest. */
export function allTokenNames(): CssVarName[] {
  const out: CssVarName[] = [];
  for (const group of Object.values(tokens)) for (const name of Object.values(group)) out.push(name);
  return out;
}

/** The chart series colours in order. Charts cycle through them. */
export const chartSeries: readonly CssVarName[] = [
  tokens.chart.series1,
  tokens.chart.series2,
  tokens.chart.series3,
  tokens.chart.series4,
  tokens.chart.series5,
];
