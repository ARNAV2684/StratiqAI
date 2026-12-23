/**
 * Which paths need a login, and where "next" may point (S3.2.5).
 * Pure functions: the proxy, the pages and the tests all use the same rules.
 */

/** Where a client lands in the app: Nova's Command Center (S2.2.4, 21 Nov 2026). */
export const APP_HOME = '/command';

/** Where invites to a company wait for the person's own yes (SEC2.E). */
export const ACCEPT_INVITES = '/accept-invites';

/**
 * Pages of the client app. Each needs a membership and finished onboarding. Nova's pages since S2.2.4
 * (Arnav, 21 Nov 2026: "Nova's + Revenue, Spending"); the earlier rooms stay listed because they redirect.
 */
export const APP_PREFIXES = [
  '/command',
  '/lab',
  '/health-check',
  '/forecast',
  '/alerts',
  '/memory',
  '/report',
  '/visuals',
  '/welcome',
  '/boot',
  '/home',
  '/cash',
  '/revenue',
  '/spending',
  '/scenarios',
  '/ask',
  '/actions',
  '/connections',
  '/rows',
  '/settings',
] as const;

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export type Area = 'public' | 'app' | 'onboarding' | 'admin';

/** Which part of the product a path belongs to. Everything not listed is public. */
export function areaOf(pathname: string): Area {
  if (under(pathname, '/admin')) return under(pathname, '/admin/sign-in') ? 'public' : 'admin';
  if (under(pathname, '/onboarding')) return 'onboarding';
  if (under(pathname, '/no-access')) return 'app';
  // SEC2.E: accepting an invite to another company needs a login, not a company.
  if (under(pathname, ACCEPT_INVITES)) return 'app';
  // SEC3.A: two-step sign-in belongs to the person, whatever company or team they are in.
  if (under(pathname, '/two-step')) return 'app';
  if (APP_PREFIXES.some((p) => under(pathname, p))) return 'app';
  return 'public';
}

/** Where a signed-out visitor is sent, remembering where they were going. */
export function signInPathFor(pathname: string, search = ''): string {
  const base = areaOf(pathname) === 'admin' ? '/admin/sign-in' : '/sign-in';
  const next = safeNext(`${pathname}${search}`);
  return next ? `${base}?next=${encodeURIComponent(next)}` : base;
}

/**
 * A "next" value is only ever a path inside this app. Anything else (another site, a
 * protocol-relative URL, a backslash trick) is dropped, so a link can't bounce someone off-site.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.length === 0 || value.length > 500) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\\\s]/.test(value) || value.includes('://')) return null;
  if (under(value.split('?')[0] ?? '', '/auth') || value.startsWith('/api/')) return null;
  return value;
}
