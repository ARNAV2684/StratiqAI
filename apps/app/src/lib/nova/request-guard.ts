/**
 * S11.4.1 · Nova's chat routes take requests from the app's own pages only. A page on another site can make a
 * signed-in founder's browser send a request (cross-site request forgery); these checks refuse it.
 *
 * - `Sec-Fetch-Site` (sent by every current browser) must be `same-origin`, or `none` (typed or bookmarked).
 * - Without it, an `Origin` header must be the app's own.
 * - Neither header means no browser sent it (a script or a test), which a forged page can't arrange.
 * - Asking must be JSON (`Content-Type: application/json`): a plain HTML form can't send that.
 */
export function crossSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin' && site !== 'none';
  const origin = request.headers.get('origin');
  if (!origin) return false;
  return origin !== new URL(request.url).origin;
}

export function isJson(request: Request): boolean {
  const type = request.headers.get('content-type') ?? '';
  return type.split(';')[0]!.trim().toLowerCase() === 'application/json';
}

/** The refusal, as plain JSON. */
export function refusedCrossSite(): Response {
  return Response.json(
    { ok: false, code: 'cross_site', message: 'That request didn’t come from StratiqAI.' },
    { status: 403 },
  );
}
