'use client';
/**
 * S9 chunk E · The rows behind any number (S9.3.4). Arnav, 30 Nov 2026: "Side drawer, then full table" and
 * "Every card and table figure".
 * - `DrillFigure` wraps a saved figure on a page: a button that names its saved number (`data-drill`) and opens
 *   the drawer.
 * - The drawer shows the number, the numbers it is worked out from (each one clickable, so the chain leads back to
 *   its rows), and its first rows, from `GET /api/drill`; "Open full table" goes to the rows page.
 * - Polish item 14 (Anshuman, 4 Dec 2026): opening a number it is worked out from keeps the trail, and
 *   "Back to …" returns to the previous number, one level at a time. Close leaves the whole trail.
 * The tour (and the preview pages) read the practice company's sample rows; a signed-in company reads its own.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AnimatePresence,
  ArrowLeft,
  ArrowRight,
  MessageCircle,
  X,
  motion,
  useReducedMotion,
} from '@stratiq/ui/nova/kit';
import { cents, count } from '@stratiq/ui/nova';
import { numberName } from '@/lib/drill/names';
import { drawerQuestion } from '@/lib/nova/ask-about';
import { prefillNova } from '@/lib/nova/prefill';
import type { DrillKey, DrillView } from '@/lib/run/drill';
import { figureText } from '@/lib/home/figure-text';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { useMaybeRun } from '../run-context';
import { useViewHref } from '../shell/view-href';
import { track } from '@/lib/analytics/events';

export type { DrillKey };

/** What the drill route answers: the view, or why there is none. */
export type DrillResponse = DrillView & { ok: boolean; message?: string };

const FAILED = (message: string): DrillResponse => ({
  ok: false,
  message,
  key: { metric: '', period: '', scenario: '' },
  result: null,
  parents: [],
  total: 0,
  page: 0,
  pageSize: 0,
  rows: [],
});

/** Reads one page of the rows behind a number; never throws. */
export async function fetchDrill(url: string): Promise<DrillResponse> {
  try {
    return (await (await fetch(url)).json()) as DrillResponse;
  } catch {
    return FAILED('The rows couldn’t be read.');
  }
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

/** The rows page's link for a number. */
export function rowsPath(key: DrillKey, label: string): string {
  const q = new URLSearchParams({ metric: key.metric, period: key.period, scenario: key.scenario, label });
  return `/rows?${q.toString()}`;
}

/** Opens the rows drawer for a saved number; null outside a page with the drawer. */
export function useDrillOpen(): ((o: Opened) => void) | null {
  return useContext(DrillContext);
}

/** A saved figure on a page, clickable to see the rows behind it. Screen readers hear the figure, then the hint. */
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
    >
      {children}
      <span className="sr-only">: see the rows behind {label}</span>
    </button>
  );
}

export function DrillProvider({ children }: { children: ReactNode }) {
  // The trail of numbers opened in the drawer: the last one shows; Back drops it (polish item 14).
  const [trail, setTrail] = useState<Opened[]>([]);
  // Where focus was when the drawer opened, so closing returns it to the figure.
  const opener = useRef<HTMLElement | null>(null);
  const open = useCallback((o: Opened) => {
    if (!opener.current) opener.current = document.activeElement as HTMLElement | null;
    // S9.5.5: a number clicked open, by its page and the metric's name only.
    track({ name: 'number_opened', page: window.location.pathname, metric: o.key.metric });
    // From a page the trail starts afresh; from inside the drawer it grows by one level.
    setTrail((t) => [...t, o]);
  }, []);
  const back = useCallback(() => setTrail((t) => t.slice(0, -1)), []);
  const close = useCallback(() => {
    setTrail([]);
    opener.current?.focus();
    opener.current = null;
  }, []);
  return (
    <DrillContext.Provider value={open}>
      {children}
      <DrillDrawer
        opened={trail.at(-1) ?? null}
        previous={trail.at(-2) ?? null}
        onBack={back}
        onClose={close}
      />
    </DrillContext.Provider>
  );
}

function DrillDrawer({
  opened,
  previous,
  onBack,
  onClose,
}: {
  opened: Opened | null;
  /** The number this one was opened from inside the drawer, if any. */
  previous: Opened | null;
  onBack: () => void;
  onClose: () => void;
}) {
  const [rateDigits] = useRateDigits();
  const practice = usePracticeRows();
  const href = useViewHref();
  const reduce = useReducedMotion();
  const closeButton = useRef<HTMLButtonElement>(null);
  // The rows belong to the request that read them; a new number shows "Reading the rows…" until its own arrive.
  const [got, setGot] = useState<{ url: string; d: DrillResponse } | null>(null);
  const url = useMemo(() => (opened ? drillUrl(opened.key, practice) : null), [opened, practice]);
  const data = got && got.url === url ? got.d : null;
  const runId = useMaybeRun()?.meta.run_id ?? '';
  const ask = data?.ok && data.result ? drawerQuestion(data.result, runId) : null;

  useEffect(() => {
    if (!url) return;
    let live = true;
    void fetchDrill(url).then((d) => live && setGot({ url, d }));
    return () => {
      live = false;
    };
  }, [url]);

  useEffect(() => {
    if (!opened) return;
    closeButton.current?.focus();
    // Caught first and kept here: opened from Nova's answer, Escape closes the rows, not the chat under them.
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [opened, onClose]);

  return (
    <AnimatePresence>
      {opened && (
        <>
          {/* Above Nova's chat drawer (z-modal, 400): a figure in an answer opens its rows on top (S11.4.1). */}
          <motion.div
            className="no-print fixed inset-0 z-[405] bg-scrim"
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
            className="fixed inset-y-0 right-0 z-[410] flex w-full max-w-[520px] flex-col border-l border-rule bg-paper-2 shadow-xl"
            initial={reduce ? false : { x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 40, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <header className="flex items-start justify-between gap-sm border-b border-rule p-lg">
              <div className="min-w-0">
                {previous && (
                  <button
                    type="button"
                    data-slot="drill-back"
                    onClick={onBack}
                    className="mb-xs inline-flex min-h-[44px] items-center gap-2xs text-left text-sm text-ink-2 hover:text-ink"
                  >
                    <ArrowLeft size={14} aria-hidden="true" className="shrink-0" /> Back to {previous.label}
                  </button>
                )}
                <p className="label">The rows behind</p>
                <h2 className="text-xl">{opened.label}</h2>
                {data?.result && (
                  <p className="num mt-2xs text-2xl text-ink">{figureText(data.result, rateDigits)}</p>
                )}
              </div>
              <button
                ref={closeButton}
                type="button"
                onClick={onClose}
                className="icon-btn"
                aria-label="Close"
              >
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
                            <span className="text-ink-2">{numberName(p)}</span>
                            <span className="num text-ink">
                              <DrillFigure
                                metric={p.metric}
                                period={p.period}
                                scenario={p.scenario}
                                label={numberName(p)}
                              >
                                {figureText(p)}
                              </DrillFigure>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  <h3 className="text-md">
                    {data.total === 0 ? (
                      'No rows of its own'
                    ) : (
                      <>
                        Rows (<span className="num">{count(data.total)}</span>)
                      </>
                    )}
                  </h3>
                  {data.total === 0 && (
                    <p className="mt-2xs text-sm text-muted">
                      {data.parents.length > 0
                        ? 'It is worked out from the numbers above. Open any of them for its rows.'
                        : 'The engine works this number out from your history (a forecast or a check), so no single row sits behind it.'}
                    </p>
                  )}
                  {data.total > 0 && (
                    <ul className="mt-xs divide-y divide-rule text-sm">
                      {data.rows.map((r, i) => (
                        <li key={`${r.id}-${i}`} className="flex items-start justify-between gap-sm py-xs">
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
            {data?.ok && data.result && (data.total > 0 || ask) && (
              <footer className="flex flex-wrap items-center gap-sm border-t border-rule p-lg">
                {data.total > 0 && (
                  <Link
                    href={href(rowsPath(opened.key, opened.label))}
                    onClick={onClose}
                    className="btn btn-primary inline-flex items-center gap-2xs"
                  >
                    Open full table <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
                {ask && (
                  // S11.4.3: Arnav, 2 Dec 2026: "In the rows drawer", only where Nova answers that number.
                  <button
                    type="button"
                    className="btn inline-flex items-center gap-2xs"
                    onClick={() => {
                      onClose();
                      prefillNova(ask);
                    }}
                  >
                    <MessageCircle size={16} aria-hidden="true" /> Ask Nova about this
                  </button>
                )}
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/** A saved figure (`Figure` from the run's lookups), clickable to see the rows behind it. */
export function DrillSaved({
  f,
  label,
  children,
}: {
  f: { metric: string; period: string; scenario: string };
  label: string;
  children: ReactNode;
}) {
  return (
    <DrillFigure metric={f.metric} period={f.period} scenario={f.scenario} label={label}>
      {children}
    </DrillFigure>
  );
}
