/**
 * A way back from a drill-down (polish item 14, Anshuman, 4 Dec 2026): "each drill-down gets a Back control
 * that returns to the previous drill-down level or page, not only to the top."
 *
 * A card's "More details" link names the page it came from (`?back=command`); the page it opens shows
 * "Back to Command Center" above its content. Only the app's own menu pages are accepted, so the link can
 * never send the founder anywhere else.
 */

export const BACK_PARAM = 'back';

/** The app's menu pages a drill-down can lead back to, by their link words. */
export interface BackPage {
  to: string;
  label: string;
}

/** The page a path belongs to ('/design/app/command' and '/command' are both 'command'). */
export function pageSlug(pathname: string): string {
  return pathname.split('?')[0]!.split('/').filter(Boolean).pop() ?? '';
}

/** A link that remembers which page it was opened from. */
export function withBack(link: string, fromPathname: string): string {
  const slug = pageSlug(fromPathname);
  if (!slug) return link;
  return `${link}${link.includes('?') ? '&' : '?'}${BACK_PARAM}=${encodeURIComponent(slug)}`;
}

/** Where "Back" goes, or null when the page wasn't opened from another page (or the link names no menu page). */
export function backTarget(
  params: Pick<URLSearchParams, 'get'>,
  pages: readonly BackPage[],
  currentPathname: string,
): BackPage | null {
  const slug = params.get(BACK_PARAM);
  if (!slug || slug === pageSlug(currentPathname)) return null;
  return pages.find((p) => p.to === `/${slug}`) ?? null;
}
