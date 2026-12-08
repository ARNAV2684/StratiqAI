'use client';
/**
 * S10.3.3 · The saved versions, below Nova's read (Arnav, 2 Dec 2026: "On the what-if page, below Nova's
 * read"): newest first, 20 at a time, each with who saved it, when, why, and what Nova predicted that day.
 * Tick two to compare them side by side; "Open in the editor" tries a version again on today's numbers (a
 * trial run, nothing saved). Old versions are never changed.
 */
import { useState } from 'react';
import { Figures, StatusChip, dayLong } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import type { VersionView } from '@/lib/what-if/history';
import { choiceRows, predictionInWords } from './what-if-words';
import type { VersionsState } from './use-versions';

const day = (iso: string) => dayLong(iso.slice(0, 10));

export function SavedVersions({
  state,
  practice,
  onOpen,
  onShowMore,
}: {
  state: VersionsState;
  practice: boolean;
  onOpen: (v: VersionView) => void;
  onShowMore: () => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (n: number) =>
    setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n].slice(-2)));
  const compared = picked
    .map((n) => state.versions.find((v) => v.version === n))
    .filter((v): v is VersionView => v !== undefined)
    .sort((a, b) => a.version - b.version);

  return (
    <section data-nova="lab-versions" className="panel card" aria-labelledby="lab-versions-heading">
      <div className="card-h">
        <h2 id="lab-versions-heading">Saved versions</h2>
        {state.versions.length > 1 && <span className="text-xs text-muted">Tick two to compare them.</span>}
      </div>
      {practice ? (
        <p className="mt-sm text-sm text-muted">Practice tour: nothing is saved, so there are no versions.</p>
      ) : state.loading ? (
        <p className="mt-sm text-sm text-muted">Reading your saved versions…</p>
      ) : state.failed ? (
        <p role="alert" className="mt-sm text-sm text-bad">
          Your saved versions couldn’t load. Reload the page to try again.
        </p>
      ) : state.versions.length === 0 ? (
        <p className="mt-sm text-sm text-muted">
          No saved versions yet. Save a what-if with a reason and it shows here.
        </p>
      ) : (
        <ol className="mt-xs divide-y divide-rule">
          {state.versions.map((v, i) => (
            <li key={v.version} className="flex gap-sm py-sm">
              <input
                type="checkbox"
                className="mt-[3px]"
                aria-label={`Compare version ${v.version}`}
                checked={picked.includes(v.version)}
                onChange={() => toggle(v.version)}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-xs">
                  <span className="font-medium text-ink">
                    Version <span className="num">{v.version}</span>
                  </span>
                  {i === 0 && <StatusChip tone="arc">In use</StatusChip>}
                  <span className="text-xs text-muted">
                    <Figures text={`${day(v.savedAt)} · ${v.by}`} />
                  </span>
                </div>
                <p className="mt-2xs text-sm text-ink-2">“{v.reason}”</p>
                {predictionInWords(v.prediction) && (
                  <p className="mt-2xs text-xs text-muted">
                    <Figures text={predictionInWords(v.prediction)!} />
                  </p>
                )}
              </div>
              <button type="button" className="btn btn-sm self-start" onClick={() => onOpen(v)}>
                Open in the editor
              </button>
            </li>
          ))}
        </ol>
      )}
      {state.more && !practice && (
        <button type="button" className="btn btn-sm mt-sm" onClick={onShowMore}>
          Show more
        </button>
      )}

      {compared.length === 2 && (
        <div data-nova="lab-compare" className="mt-lg">
          <h3 className="text-md">
            Version <span className="num">{compared[0]!.version}</span> and version{' '}
            <span className="num">{compared[1]!.version}</span>, side by side
          </h3>
          <div
            className="relative mt-sm overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Two saved versions, side by side"
          >
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">What</span>
                  </th>
                  {compared.map((v) => (
                    <th key={v.version} scope="col">
                      Version <span className="num">{v.version}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {choiceRows(compared[0]!.choices).map(([label], row) => {
                  const values = compared.map((v) => choiceRows(v.choices)[row]![1]);
                  return (
                    <tr key={label}>
                      <th scope="row" className="font-medium">
                        {label}
                      </th>
                      {values.map((value, i) => (
                        <td key={i} className={clsx('num', values[0] !== values[1] && 'text-ink')}>
                          <Figures text={value} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
                <tr>
                  <th scope="row" className="font-medium">
                    Why
                  </th>
                  {compared.map((v) => (
                    <td key={v.version}>“{v.reason}”</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="font-medium">
                    Saved
                  </th>
                  {compared.map((v) => (
                    <td key={v.version}>
                      <Figures text={`${day(v.savedAt)} · ${v.by}`} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="font-medium">
                    Nova’s prediction that day
                  </th>
                  {compared.map((v) => (
                    <td key={v.version}>
                      <Figures text={predictionInWords(v.prediction) ?? 'None kept'} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
