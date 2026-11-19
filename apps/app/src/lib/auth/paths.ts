/**
 * Which paths need a login, and where "next" may point (S3.2.5).
 * Pure functions: the proxy, the pages and the tests all use the same rules.
 */

/** Rooms of the client app. Each needs a membership and finished onboarding. */
export const APP_PREFIXES = [
  '/home',
  '/cash',
  '/revenue',
  '/spending',
  '/scenarios',
  '/ask',
  '/actions',
  '/connections',
  '/settings',
] as const;

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export type Area = 'public' | 'app' | 'onboarding' | 'admin';

/** Which part of the product a path belongs to. Everything not listed is public. */
export function areaOf(pathname: string): Area {
  if (under(pathname, '/admin')) return under(pathname, '/admin/sign-in') ? 'public' : 'admin';
  if (under(pathname, '/onboarding')) return 'onboarding';
  if (under(pathname, '/no-access')) return 'app';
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
