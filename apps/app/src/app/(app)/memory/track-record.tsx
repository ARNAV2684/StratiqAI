'use client';
/**
 * S12.8.3 · Nova's track record on a real company's Memory page (S12 chunk E), at `#track-record`. Read from
 * `/api/memory/track-record`; nothing is worked out here (rule 6): every number is a saved one, formatted.
 *
 * Chosen under Arnav's 4 Dec 2026 rule (the recommended option): S8.8.1's cash calls from the latest run, then
 * each saved what-if's call against what happened since. The practice tour keeps its own panel. The onboarding
 * first look (the other half of S12.8.3) waits for parked S4.
 */
import { useEffect, useState } from 'react';
import { Figures, StatusChip, cents, dayLong, monthLong } from '@stratiq/ui/nova';
import { outcomeInWords, type TrackRecordAnswer, type TrackRecordView } from '@/lib/memory/track-record';

export const TRACK_TITLE = 'Nova’s track record';
export const TRACK_SUB =
  'At the end of each month Nova called your cash three months on. Here is each call against what the bank then held.';
export const NO_CALLS =
  'Nova’s first call is judged three months after your books start, once a newer run has that month.';
export const NO_DECISIONS =
  'Save a what-if with a reason in the Decision Lab, and once a month has closed you’ll see how it turned out here.';
export const LOAD_FAILED = 'Nova’s track record couldn’t be loaded. Try again in a moment.';

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; view: TrackRecordView };

function Verdict({ hit }: { hit: boolean | null }) {
  if (hit === null) return <span className="text-muted">Not known</span>;
  return hit ? <span className="text-ok">Yes</span> : <span className="text-bad">No</span>;
}

export function TrackRecord() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const answer = (await (await fetch('/api/memory/track-record')).json()) as
          TrackRecordAnswer | { ok: false };
        if (!live) return;
        if (!answer.ok || answer.practice) setState({ kind: 'failed' });
        else setState({ kind: 'ready', view: answer });
      } catch {
        if (live) setState({ kind: 'failed' });
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  return (
    <section data-memory="track-record" className="panel p-lg" aria-labelledby="track-record-title">
      <h2 id="track-record-title" className="text-lg">
        {TRACK_TITLE}
      </h2>
      {state.kind === 'loading' && <p className="mt-sm text-sm text-muted">Loading…</p>}
      {state.kind === 'failed' && <p className="mt-sm text-sm text-muted">{LOAD_FAILED}</p>}
      {state.kind === 'ready' && <TrackRecordBody view={state.view} />}
    </section>
  );
}

/** The panel's body for one loaded track record (exported for its tests). */
export function TrackRecordBody({ view }: { view: TrackRecordView }) {
  return (
    <>
      {view.calls !== null && view.hits !== null && view.calls > 0 ? (
        <p className="mt-sm text-2xl text-ink">
          Cash calls within 10%: <span className="num">{view.hits}</span> of{' '}
          <span className="num">{view.calls}</span>
        </p>
      ) : null}
      <p className="mt-2xs text-sm text-muted">{TRACK_SUB}</p>
      {view.items.length === 0 ? (
        <p className="mt-md text-sm italic text-muted">{NO_CALLS}</p>
      ) : (
        <div
          className="relative mt-md overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Nova’s cash calls"
        >
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Called at the end of</th>
                <th scope="col">Nova said, three months on</th>
                <th scope="col">The bank held</th>
                <th scope="col">Within 10%?</th>
              </tr>
            </thead>
            <tbody>
              {view.items.map((c) => (
                <tr key={c.month}>
                  <td className="num">{monthLong(c.month)}</td>
                  <td className="num">{cents(c.projectedCents)}</td>
                  <td className="num">{cents(c.actualCents)}</td>
                  <td>
                    <Verdict hit={c.hit} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="mt-lg text-md">Your decisions: what Nova said and what happened</h3>
      {view.decisions.length === 0 ? (
        <p className="mt-2xs text-sm italic text-muted">{NO_DECISIONS}</p>
      ) : (
        <ul className="mt-sm space-y-sm">
          {view.decisions.map((d) => (
            <li key={d.decisionEventId} className="rounded-card border border-rule p-md">
              <div className="flex flex-wrap items-center justify-between gap-xs">
                <p className="text-ink-2">
                  “<Figures text={d.reason} />”
                </p>
                {d.check === null ? (
                  <StatusChip>Too early to tell</StatusChip>
                ) : (
                  <StatusChip tone={d.check.close ? 'gain' : 'warn'}>
                    {d.check.close ? 'Close to the call' : 'Off the call'}
                  </StatusChip>
                )}
              </div>
              <p className="mt-2xs text-sm text-muted">Saved on {dayLong(d.savedOn)}</p>
              <p className="mt-2xs text-sm text-ink-2">
                <Figures text={outcomeInWords(d.check)} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
