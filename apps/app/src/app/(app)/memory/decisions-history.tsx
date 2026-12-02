'use client';
/**
 * S10.4.1 · The decisions history, at the top of the Memory page (Arnav, 2 Dec 2026: "On the Memory page, at
 * the top"): every saved what-if, dismissed alert and confirmed bank account, with who, when and why, newest
 * first, 20 at a time with "Show more" (Arnav, 30 Nov 2026: "Everything, 20 at a time"), filtered by kind.
 * Read from `/api/decisions`; nothing is worked out here. The practice tour has none: it saves nothing.
 */
import { useCallback, useEffect, useState } from 'react';
import { Figures, Segmented, StatusChip, dayLong } from '@stratiq/ui/nova';
import type { HistoryEntry, HistoryPage } from '@/lib/what-if/history';
import { predictionInWords } from '../lab/what-if-words';

type Filter = 'all' | 'saved' | 'dismissed' | 'confirmed';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'saved', label: 'What-ifs saved' },
  { id: 'dismissed', label: 'Alerts dismissed' },
  { id: 'confirmed', label: 'Bank accounts' },
];

const EMPTY: Record<Filter, string> = {
  all: 'No decisions yet. Save a what-if with a reason on the Decision Lab and it shows here.',
  saved: 'No what-ifs saved yet.',
  dismissed: 'No alerts dismissed yet.',
  confirmed: 'No bank accounts confirmed yet.',
};

type Answer = ({ ok: true; practice: boolean } & HistoryPage) | { ok: false };

interface State {
  entries: HistoryEntry[];
  next: HistoryPage['next'];
  loading: boolean;
  failed: boolean;
}

function title(e: HistoryEntry): string {
  if (e.kind === 'assumptions_saved')
    return e.version === null ? 'Saved a what-if' : `Saved what-if version ${e.version}`;
  if (e.kind === 'item_dismissed') return 'Dismissed an alert';
  return e.answer === false ? 'Said an account is not a bank account' : 'Confirmed a bank account';
}

export function DecisionsHistory({ practice }: { practice: boolean }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [state, setState] = useState<State>({ entries: [], next: null, loading: true, failed: false });

  const load = useCallback(
    async (which: Filter, after?: HistoryPage['next']) => {
      const q = new URLSearchParams({ filter: which });
      if (practice) q.set('practice', '1');
      if (after) {
        q.set('beforeAt', after.occurredAt);
        q.set('beforeId', after.id);
      }
      try {
        const answer = (await (await fetch(`/api/decisions?${q}`)).json()) as Answer;
        if (!answer.ok) throw new Error('refused');
        setState((s) => ({
          entries: after ? [...s.entries, ...answer.entries] : answer.entries,
          next: answer.next,
          loading: false,
          failed: false,
        }));
      } catch {
        setState((s) => ({ ...s, loading: false, failed: true }));
      }
    },
    [practice],
  );

  useEffect(() => {
    const timer = setTimeout(() => void load(filter), 0);
    return () => clearTimeout(timer);
  }, [load, filter]);

  return (
    <section
      data-nova="decisions"
      className="panel p-lg md:p-xl"
      aria-labelledby="decisions-heading"
      aria-busy={state.loading}
    >
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div>
          <h2 id="decisions-heading" className="text-xl">
            Your decisions
          </h2>
          <p className="mt-2xs text-sm text-muted">
            Who decided what, when and why. Nothing here is ever changed.
          </p>
        </div>
        <Segmented
          label="Show"
          size="sm"
          value={filter}
          onChange={(f) => {
            setState((s) => ({ ...s, loading: true }));
            setFilter(f);
          }}
          options={FILTERS}
        />
      </div>
      {practice ? (
        <p className="mt-md text-sm text-muted">
          Practice tour: nothing is saved, so there are no decisions here. Your company’s history shows once
          you save a what-if with a reason.
        </p>
      ) : state.failed ? (
        <p role="alert" className="mt-md text-sm text-bad">
          Your decisions couldn’t load. Reload the page to try again.
        </p>
      ) : state.loading && state.entries.length === 0 ? (
        <p className="mt-md text-sm text-muted">Reading your decisions…</p>
      ) : state.entries.length === 0 ? (
        <p className="mt-md text-sm text-muted">{EMPTY[filter]}</p>
      ) : (
        <ol className="mt-md space-y-md border-l border-rule pl-md">
          {state.entries.map((e) => (
            <li key={e.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-[7px] -left-[21px] size-[9px] rounded-full border border-rule-2 bg-paper"
              />
              <div className="flex flex-wrap items-center gap-xs">
                <span className="font-medium text-ink">
                  <Figures text={title(e)} />
                </span>
                {e.kind === 'assumptions_saved' && <StatusChip tone="arc">What-if</StatusChip>}
              </div>
              <p className="text-xs text-muted">
                <Figures text={`${dayLong(e.at.slice(0, 10))} · ${e.by}`} />
              </p>
              {e.reason && <p className="mt-2xs text-sm text-ink-2">“{e.reason}”</p>}
              {e.changed && (
                <p className="mt-2xs text-xs text-muted">
                  <Figures text={`Changed ${e.changed}.`} />
                </p>
              )}
              {predictionInWords(e.prediction) && (
                <p className="mt-2xs text-xs text-muted">
                  <Figures text={predictionInWords(e.prediction)!} />
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      {state.next && !practice && (
        <button type="button" className="btn btn-sm mt-md" onClick={() => void load(filter, state.next)}>
          Show more
        </button>
      )}
    </section>
  );
}
