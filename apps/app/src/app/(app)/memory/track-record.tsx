'use client';
/**
 * S12.8.3 · Nova's track record on a real company's Memory page (S12 chunk E), at `#track-record`. Read from
 * `/api/memory/track-record`; nothing is worked out here (rule 6): every number is a saved one, formatted.
 *
 * Chosen under Arnav's 4 Dec 2026 rule (the recommended option): S8.8.1's cash calls from the latest run, then
 * each saved what-if's call against what happened since. The practice tour shows the cash calls of its own saved run
 * (`PracticeTrackRecord`, 23 Dec 2026), and no what-ifs: it saves none.
 *
 * The redesign, step 5 (8 Dec 2026): each call as two dots, with every figure in the table under "Show every call".
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Figures, StatusChip, cents, dayLong, monthLong } from '@stratiq/ui/nova';
import { Calls, type Call } from '@/components/charts/calls';
import { outcomeInWords, type TrackRecordAnswer, type TrackRecordView } from '@/lib/memory/track-record';

export const TRACK_TITLE = 'How often Nova was right';
export const TRACK_SUB =
  'At the end of each month Nova called your cash three months on. Here is each call against what the bank then held.';
export const NO_CALLS =
  'Nova’s first call is judged three months after your books start, once a newer run has that month.';
export const NO_DECISIONS =
  'Save a what-if with a reason in the Decision Lab, and once a month has closed you’ll see how it turned out here.';
export const LOAD_FAILED = 'Nova’s track record couldn’t be loaded. Try again in a moment.';

type CashCallsView = Pick<TrackRecordView, 'calls' | 'hits' | 'items'>;
type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; view: TrackRecordView };

function Verdict({ hit }: { hit: boolean | null }) {
  if (hit === null) return <span className="text-muted">Not known</span>;
  return hit ? <span className="text-ok">Yes</span> : <span className="text-bad">No</span>;
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <section data-memory="track-record" className="panel thin card" aria-labelledby="track-record-title">
      <h2 id="track-record-title">{TRACK_TITLE}</h2>
      {children}
    </section>
  );
}

/** The practice tour's panel: its saved run's cash calls, nothing fetched. */
export function PracticeTrackRecord({ record }: { record: CashCallsView }) {
  return (
    <Panel>
      <CashCalls view={record} />
    </Panel>
  );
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
    <Panel>
      {state.kind === 'loading' && <p className="mt-sm text-sm text-muted">Loading…</p>}
      {state.kind === 'failed' && <p className="mt-sm text-sm text-muted">{LOAD_FAILED}</p>}
      {state.kind === 'ready' && <TrackRecordBody view={state.view} />}
    </Panel>
  );
}

/** The run's own "hits of calls", then each cash call as saved. */
function CashCalls({ view }: { view: CashCallsView }) {
  const calls: Call[] = view.items.flatMap((c) =>
    c.projectedCents === null || c.actualCents === null
      ? []
      : [{ month: c.month, said: c.projectedCents, held: c.actualCents }],
  );
  return (
    <>
      {view.calls !== null && view.hits !== null && view.calls > 0 ? (
        <p className="hits">
          <span className="sub">Cash calls within 10%:</span>{' '}
          <span className="big">
            <span className="num">{view.hits}</span> of <span className="num">{view.calls}</span>
          </span>
        </p>
      ) : null}
      <p className="mt-2xs text-sm text-muted">{TRACK_SUB}</p>
      {view.items.length === 0 ? (
        <p className="mt-md text-sm italic text-muted">{NO_CALLS}</p>
      ) : (
        <>
          <div className="mt-sm">
            <Calls
              calls={calls}
              label={`Nova’s cash calls against what the bank held, ${calls.length} of them. The table under “Show every call” has each figure.`}
            />
          </div>
          {calls.length > 0 && (
            <ul className="key mt-xs" aria-label="Chart key">
              <li>
                <i aria-hidden="true" className="said" /> What Nova said
              </li>
              <li>
                <i aria-hidden="true" /> What the bank held
              </li>
            </ul>
          )}
          <details className="gloss mt-sm">
            <summary>Show every call</summary>
            <div
              className="relative mt-sm overflow-x-auto"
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
          </details>
        </>
      )}
    </>
  );
}

/** The panel's body for one loaded track record (exported for its tests). */
export function TrackRecordBody({ view }: { view: TrackRecordView }) {
  return (
    <>
      <CashCalls view={view} />

      <h3 className="mt-lg max-w-none border-t border-rule pt-md text-md">
        Your decisions: what Nova said and what happened
      </h3>
      {view.decisions.length === 0 ? (
        <p className="mt-2xs text-sm italic text-muted">{NO_DECISIONS}</p>
      ) : (
        <ul className="mt-sm space-y-sm">
          {view.decisions.map((d) => (
            <li key={d.decisionEventId} className="rounded-card bg-paper-3 p-md">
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
