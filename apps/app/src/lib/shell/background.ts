/**
 * "Background graphics" (Anshuman's review, 23 Dec 2026, item 07): the moving cloud, the smoke in dark cards, the
 * glows and the frosted blur. Off gives a plain white or near-black page.
 *
 * Like "Hide numbers", the choice lives in a cookie that the root layout reads, so a plain page never flashes its
 * graphics. The plain look itself is in `app/pages.css`, under `data-graphics='off'`.
 */

/** The cookie that remembers the choice. The root layout reads it. */
export const GRAPHICS_COOKIE = 'stratiq-graphics';

/** On, unless the cookie says off. */
export const graphicsFrom = (value: string | undefined): boolean => value !== 'off';

/** Turn the graphics on or off now, and remember it on this computer for a year. */
export function setGraphics(on: boolean) {
  const { dataset } = document.documentElement;
  if (on) delete dataset.graphics;
  else dataset.graphics = 'off';
  document.cookie = `${GRAPHICS_COOKIE}=${on ? 'on' : 'off'}; path=/; max-age=31536000; samesite=lax`;
}
