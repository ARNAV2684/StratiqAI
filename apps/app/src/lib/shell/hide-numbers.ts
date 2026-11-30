/**
 * "Hide numbers" for screen sharing (S9.1.4). Arnav, 30 Nov 2026: "Eye button, remembered": an eye button
 * in the top bar blurs every number on every page in one click, and it stays on next time on the same
 * computer.
 *
 * Like Paper or Graphite (S2.2.2), the choice lives in a cookie that the root layout reads, so it is set on
 * <html> before the page paints: a page opened while sharing never flashes its numbers.
 */

/** The cookie that remembers the choice. The root layout reads it. */
export const HIDE_COOKIE = 'stratiq-hide-numbers';

/**
 * What marks a number on a page. Every number a page shows sits inside one of these (the page-by-page test
 * checks it), and the blur covers all of them, chart labels and tooltips included.
 */
export const NUMBER_MARKS = ['.num', '.tabular', '.figure'] as const;
const CHART_TEXT = ['.recharts-cartesian-axis-tick-value', '.recharts-tooltip-wrapper', '.recharts-label'];

/** The blur, on every number, while <html> carries `data-hide-numbers`. */
export const HIDE_NUMBERS_CSS = `[data-hide-numbers] :is(${[...NUMBER_MARKS, ...CHART_TEXT].join(', ')}) {
  filter: blur(var(--sq-privacy-blur));
  user-select: none;
}`;

/** Whether the cookie asks for hidden numbers; anything else shows them. */
export const hiddenFrom = (value: string | undefined): boolean => value === '1';

/** Hide or show every number now, and remember it on this computer for a year. */
export function setNumbersHidden(hidden: boolean) {
  const { dataset } = document.documentElement;
  if (hidden) dataset.hideNumbers = '';
  else delete dataset.hideNumbers;
  document.cookie = `${HIDE_COOKIE}=${hidden ? '1' : '0'}; path=/; max-age=31536000; samesite=lax`;
}
