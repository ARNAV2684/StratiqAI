'use client';
/**
 * S9 chunk E · The rows behind any number (S9.3.4). Arnav, 30 Nov 2026: "Side drawer, then full table" and
 * "Every card and table figure".
 * - `DrillFigure` wraps a saved figure on a page: a button that names its saved number (`data-drill`) and opens
 *   the drawer.
 * - The drawer shows the number, the numbers it is worked out from, and its first rows, from `GET /api/drill`;
 *   "Open full table" goes to the rows page with search, filter and CSV.
 * The tour (and the preview pages) read the practice company's sample rows; a signed-in company reads its own.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, ArrowRight, X, motion, useReducedMotion } from '@stratiq/ui/nova/kit';
import { cents, monthLong } from '@stratiq/ui/nova';
import type { DrillRow } from '@/lib/drill/table';
import { useMaybeRun } from '../run-context';
import { useViewHref } from '../shell/view-href';

export interface DrillKey {
  metric: string;
  period: string;
  scenario: string;
}

interface Opened {
  key: DrillKey;
  /** What the figure is, in the page's words ("Net Cash Burn, October 2026"). */
  label: string;
}

const DrillContext = createContext<((o: Opened) => void) | null>(null);

/** Whether this page reads the practice company's sample rows: the tour and the preview pages. */
export function usePracticeRows(): boolean {
  const run = useMaybeRun();
  const path = usePathname() ?? '';
  return Boolean(run?.meta.is_mock) || path.startsWith('/design');
}

/** The drill route's link for a number. */
export function drillUrl(key: DrillKey, practice: boolean, page = 0, size = 10): string {
  const q = new URLSearchParams({ metric: key.metric, period: key.period, scenario: key.scenario });
  q.set('page', String(page));
  q.set('size', String(size));
  if (practice) q.set('practice', '1');
  return `/api/drill?${q.toString()}`;
}

/** The rows page's link for a number, keeping the founder's view. */
export function rowsPath(key: DrillKey, label: string): string {
  const q = new URLSearchParams({ metric: key.metric, period: key.period, scenario: key.scenario, label });
  return `/rows?${q.toString()}`;
}

export interface DrillResponse {
  ok: boolean;
  message?: string;
  result: { metric: string; period: string; value: number | null; unit: string } | null;
  parents: {
    metric: string;
    period: string;
    scenario: string;
    value: number | null;
    unit: string;
    label: string;
  }[];
  total: number;
  rows: DrillRow[];
}

/** A saved figure, as a value: money in dollars, everything else as saved. */
export function savedText(v: { value: number | null; unit: string }): string {
  return v.unit === 'cents' ? cents(v.value) : v.value === null ? '—' : String(v.value);
}

/** A saved figure on a page, clickable to see the rows behind it. */
export function DrillFigure({
  metric,
  period,
  scenario = '',
  label,
  children,
  className,
}: Omit<DrillKey, 'scenario'> & {
  scenario?: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const open = useContext(DrillContext);
  if (!open) return <>{children}</>;
  return (
    <button
      type="button"
      data-drill={`${metric}|${period}|${scenario}`}
      onClick={() => open({ key: { metric, period, scenario }, label })}
      className={`cursor-pointer whitespace-nowrap rounded-[4px] underline decoration-rule-2 decoration-dotted underline-offset-4 hover:decoration-accent focus-visible:outline-2 ${className ?? ''}`}
      aria-label={`See the rows behind ${label}`}
    >
      {children}
    </button>
  );
}

export function DrillProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const open = useCallback((o: Opened) => setOpened(o), []);
  return (
    <DrillContext.Provider value={open}>
      {children}
      <DrillDrawer opened={opened} onClose={() => setOpened(null)} />
    </DrillContext.Provider>
  );
}

function DrillDrawer({ opened, onClose }: { opened: Opened | null; onClose: () => void }) {
  const practice = usePracticeRows();
  const href = useViewHref();
  const reduce = useReducedMotion();
  // The rows belong to the request that read them; a new number shows "Reading the rows…" until its own arrive.
  const [got, setGot] = useState<{ url: string; d: DrillResponse } | null>(null);
  const url = useMemo(() => (opened ? drillUrl(opened.key, practice) : null), [opened, practice]);
  const data = got && got.url === url ? got.d : null;

  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url)
      .then((r) => r.json() as Promise<DrillResponse>)
      .then((d) => live && setGot({ url, d }))
      .catch(
        () =>
          live &&
          setGot({
            url,
            d: {
              ok: false,
              message: 'The rows couldn’t be read.',
              result: null,
              parents: [],
              total: 0,
              rows: [],
            },
          }),
      );
    return () => {
      live = false;
    };
  }, [url]);

  useEffect(() => {
    if (!opened) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [opened, onClose]);

  return (
    <AnimatePresence>
      {opened && (
        <>
          <motion.div
            className="no-print fixed inset-0 z-[380] bg-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Rows behind ${opened.label}`}
            data-slot="drill-drawer"
            className="fixed inset-y-0 right-0 z-[390] flex w-full max-w-[520px] flex-col border-l border-rule bg-paper-2 shadow-xl"
            initial={reduce ? false : { x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 40, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <header className="flex items-start justify-between gap-sm border-b border-rule p-lg">
              <div>
                <p className="label">The rows behind</p>
                <h2 className="text-xl">{opened.label}</h2>
                {data?.result && <p className="num mt-2xs text-2xl text-ink">{savedText(data.result)}</p>}
              </div>
              <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-lg">
              {!data ? (
                <p className="text-sm text-muted">Reading the rows…</p>
              ) : !data.ok || !data.result ? (
                <p className="text-sm text-ink-2">
                  {data.message ?? 'This number isn’t in your saved numbers.'}
                </p>
              ) : (
                <>
                  {data.parents.length > 0 && (
                    <section className="mb-lg">
                      <h3 className="text-md">Worked out from</h3>
                      <ul className="mt-xs divide-y divide-rule text-sm">
                        {data.parents.map((p) => (
                          <li
                            key={`${p.metric}|${p.period}|${p.scenario}`}
                            className="flex justify-between gap-sm py-2xs"
                          >
                            <span className="text-ink-2">
                              {p.label || p.metric.replace(/_/g, ' ')}, {monthLong(p.period)}
                            </span>
                            <span className="num text-ink">{savedText(p)}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  <h3 className="text-md">
                    {data.total === 0 ? 'No rows of its own' : `Rows (${data.total})`}
                  </h3>
                  {data.total === 0 ? (
                    <p className="mt-2xs text-sm text-muted">
                      This number is worked out from the numbers above; open each of them for its rows.
                    </p>
                  ) : (
                    <ul className="mt-xs divide-y divide-rule text-sm">
                      {data.rows.map((r) => (
                        <li key={r.id} className="flex items-start justify-between gap-sm py-xs">
                          <span className="min-w-0">
                            <span className="block truncate text-ink">{r.who || r.what || r.id}</span>
                            <span className="block text-xs text-muted">
                              {r.date ?? ''} · {r.source}
                              {r.who && r.what ? ` · ${r.what}` : ''}
                            </span>
                          </span>
                          <span className="num whitespace-nowrap text-ink">{cents(r.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
            {data?.ok && data.result && data.total > 0 && (
              <footer className="border-t border-rule p-lg">
                <Link
                  href={href(rowsPath(opened.key, opened.label))}
                  onClick={onClose}
                  className="btn btn-primary inline-flex items-center gap-2xs"
                >
                  Open full table <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
