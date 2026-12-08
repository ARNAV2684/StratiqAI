/**
 * S9.5.5 · Analytics events for the dashboard, with no money values (Arnav, 1 Dec 2026: "The core set").
 *
 * - Which page was opened, and whether the visit came from an email or on the founder's own (the "comes
 *   back by choice" measure).
 * - A number clicked open, the full table, a CSV download, search used, Hide numbers.
 *
 * Every event has a fixed list of fields, and each field a fixed shape: a page path from the app's own list,
 * a metric's name (never a customer, vendor or account key), a kind, a yes/no. Nothing else gets through: no
 * figure, no name, no email, no search words. On top of that, `safeProperties` (lib/monitoring.ts) drops any
 * field whose name looks like money or personal data.
 *
 * Off until a key exists: with `NEXT_PUBLIC_POSTHOG_KEY` empty (today: no account exists), nothing is sent.
 */
import { createAnalytics, safeProperties, type Analytics } from '@/lib/monitoring';

/** The app's pages, as analytics names them (the tour's `/design/app` prefix is left off). */
export const TRACKED_PAGES = [
  '/command',
  '/forecast',
  '/health-check',
  '/revenue',
  '/spending',
  '/alerts',
  '/lab',
  '/memory',
  '/report',
  '/visuals',
  '/connections',
  '/settings',
  '/rows',
] as const;

export type VisitSource = 'email' | 'own';
export type SearchKind = 'page' | 'number' | 'customer' | 'vendor' | 'ask';

export type DashboardEvent =
  | { name: 'page_viewed'; page: string; source: VisitSource }
  | { name: 'number_opened'; page: string; metric: string }
  | { name: 'full_table_opened'; metric: string }
  | { name: 'csv_downloaded'; metric: string }
  | { name: 'search_used'; kind: SearchKind }
  | { name: 'numbers_hidden'; on: boolean };

/**
 * '/design/app/revenue', '/revenue/x' or '/revenue?mrr=…' → '/revenue' (the link's words never leave); anything
 * not one of the app's pages → 'other'.
 */
export function pageName(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? '').replace(/^\/design\/(app|real-run)(?=\/|$)/, '') || '/';
  return TRACKED_PAGES.find((p) => bare === p || bare.startsWith(`${p}/`)) ?? 'other';
}

/**
 * A metric's name only: 'expense_by_vendor:qb:vendor:56' → 'expense_by_vendor'. Keyed metrics carry a
 * customer, vendor or account after the colon; that never leaves. Only lower-case names pass.
 */
export function metricName(metric: string): string {
  const base = metric.split(':')[0] ?? '';
  return /^[a-z0-9_]{1,60}$/.test(base) ? base : 'other';
}

const KINDS: readonly SearchKind[] = ['page', 'number', 'customer', 'vendor', 'ask'];

/** The event's fields, each forced into its allowed shape. Nothing outside the list is ever added. */
export function eventProperties(e: DashboardEvent): Record<string, string | boolean> {
  switch (e.name) {
    case 'page_viewed':
      return { page: pageName(e.page), source: e.source === 'email' ? 'email' : 'own' };
    case 'number_opened':
      return { page: pageName(e.page), metric: metricName(e.metric) };
    case 'full_table_opened':
    case 'csv_downloaded':
      return { metric: metricName(e.metric) };
    case 'search_used':
      return { kind: KINDS.includes(e.kind) ? e.kind : 'other' };
    case 'numbers_hidden':
      return { on: e.on === true };
  }
}

/** Sends one event, if analytics is on. */
export function trackWith(analytics: Analytics, e: DashboardEvent): void {
  if (!analytics.enabled) return;
  analytics.track(e.name, safeProperties(eventProperties(e)));
}

/** Where a visit came from: `?from=email` on the link the email opens (S13's daily email adds it). */
export const visitSourceOf = (params: Pick<URLSearchParams, 'get'>): VisitSource =>
  params.get('from') === 'email' || params.get('utm_source') === 'email' ? 'email' : 'own';

// ——— In the browser ———

const SOURCE_KEY = 'stratiq-visit-source';
const ID_KEY = 'stratiq-anonymous-id';

/** A random id for this browser, never tied to a person; per tab if storage is blocked. */
function anonymousId(): string {
  const fresh = () => crypto.randomUUID();
  try {
    const known = window.localStorage.getItem(ID_KEY);
    if (known) return known;
    const id = fresh();
    window.localStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    return fresh();
  }
}

let browserAnalytics: Analytics | null = null;

/** The browser's analytics: off while `NEXT_PUBLIC_POSTHOG_KEY` is empty. */
export function analytics(): Analytics {
  browserAnalytics ??= createAnalytics(process.env.NEXT_PUBLIC_POSTHOG_KEY, anonymousId);
  return browserAnalytics;
}

export function track(e: DashboardEvent): void {
  if (typeof window === 'undefined') return;
  trackWith(analytics(), e);
}

/** The visit's source, kept for the tab: the first page of a visit decides it. */
export function visitSource(params: Pick<URLSearchParams, 'get'>): VisitSource {
  const now = visitSourceOf(params);
  try {
    const kept = window.sessionStorage.getItem(SOURCE_KEY) as VisitSource | null;
    if (kept === 'email' || kept === 'own') return kept;
    window.sessionStorage.setItem(SOURCE_KEY, now);
  } catch {
    // Storage blocked: this page's link decides.
  }
  return now;
}
