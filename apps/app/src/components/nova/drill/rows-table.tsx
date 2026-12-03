'use client';
/**
 * S9 chunk E · The full table behind a number (S9.3.4): every row, with search, the QuickBooks / Stripe filter,
 * pages, and "Download CSV" of exactly the rows you're looking at (Arnav, 30 Nov 2026: every row matching the
 * search and filter, all pages). It reads the rows a page of 1,000 at a time, up to 20,000, and says so when a
 * number has more. Amounts are shown as saved; nothing is added up.
 */
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Download, Search } from '@stratiq/ui/nova/kit';
import { PageHeader, Segmented, cents, count } from '@stratiq/ui/nova';
import { filterRows, pageOf, toCsv, type RowFilter } from '@/lib/drill/table';
import { drillUrl, fetchDrill, usePracticeRows, type DrillResponse } from './drill';
import { figureText } from '@/lib/home/figure-text';
import { useViewHref } from '../shell/view-href';
import { track } from '@/lib/analytics/events';

const PAGE = 25;
const LIMIT = 1000;
const MAX_PAGES = 20;

export function RowsTable() {
  const params = useSearchParams();
  const practice = usePracticeRows();
  const href = useViewHref();
  const router = useRouter();
  const metric = params.get('metric') ?? '';
  const period = params.get('period') ?? '';
  const scenario = params.get('scenario') ?? '';
  const label = params.get('label') ?? 'This number';
  const url = drillUrl({ metric, period, scenario }, practice, 0, LIMIT);
  // The rows belong to the request that read them.
  const [got, setGot] = useState<{ url: string; d: DrillResponse } | null>(null);
  const data = got && got.url === url ? got.d : null;
  const [filter, setFilter] = useState<RowFilter>({ search: '', source: 'all' });
  const [page, setPage] = useState(0);

  useEffect(() => {
    let live = true;
    void (async () => {
      const first = await fetchDrill(url);
      let rows = first.rows;
      // The route hands rows out a page at a time; read them all, so search, filter and the CSV cover every row.
      for (let p = 1; first.ok && p * LIMIT < first.total && p < MAX_PAGES; p += 1) {
        const next = await fetchDrill(drillUrl({ metric, period, scenario }, practice, p, LIMIT));
        if (!next.ok) break;
        rows = [...rows, ...next.rows];
      }
      if (live) setGot({ url, d: { ...first, rows } });
    })();
    return () => {
      live = false;
    };
  }, [url, metric, period, scenario, practice]);

  const filtered = useMemo(() => filterRows(data?.rows ?? [], filter), [data, filter]);
  const shown = pageOf(filtered, page, PAGE);
  const set = (f: Partial<RowFilter>) => {
    setFilter((old) => ({ ...old, ...f }));
    setPage(0);
  };

  // S9.5.5: the full table opened, by the metric's name only.
  useEffect(() => {
    if (metric) track({ name: 'full_table_opened', metric });
  }, [metric]);

  const download = () => {
    track({ name: 'csv_downloaded', metric });
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rows-${metric.replace(/[^a-z0-9]+/gi, '-')}-${period}.csv`;
    a.click();
    // Let the download start before the link is let go.
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push(href('/command')))}
        className="mb-md inline-flex items-center gap-2xs text-sm text-ink-2 hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Back
      </button>
      <PageHeader
        title={label}
        sub={
          data?.result ? (
            <>
              <span className="num">{figureText(data.result)}</span>, from{' '}
              <span className="num">{count(data.total)}</span> {data.total === 1 ? 'row' : 'rows'} in your
              QuickBooks and Stripe books.
            </>
          ) : (
            'The rows behind this number.'
          )
        }
      />

      {!data ? (
        <p className="text-sm text-muted">Reading the rows…</p>
      ) : !data.ok || !data.result ? (
        <p className="text-sm text-ink-2">{data.message ?? 'This number isn’t in your saved numbers.'}</p>
      ) : (
        <section className="panel p-lg" data-slot="rows-table">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <label className="relative flex min-w-[220px] flex-1 items-center">
              <span className="visually-hidden">Search the rows</span>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-sm text-muted"
              />
              <input
                type="search"
                value={filter.search}
                onChange={(e) => set({ search: e.target.value })}
                placeholder="Search by vendor, customer or memo"
                className="min-h-[36px] w-full rounded-pill border border-rule bg-paper-3 pl-[34px] pr-md text-sm"
              />
            </label>
            <Segmented
              label="Source"
              size="sm"
              value={filter.source}
              onChange={(source) => set({ source })}
              options={[
                { id: 'all', label: 'All' },
                { id: 'QuickBooks', label: 'QuickBooks' },
                { id: 'Stripe', label: 'Stripe' },
              ]}
            />
            <button type="button" className="btn btn-sm inline-flex items-center gap-2xs" onClick={download}>
              <Download size={14} aria-hidden="true" /> Download CSV
            </button>
          </div>
          {data.total > MAX_PAGES * LIMIT && (
            <p className="mt-sm text-xs text-muted">
              This number has <span className="num">{count(data.total)}</span> rows; the table, search and CSV
              cover the first <span className="num">{count(MAX_PAGES * LIMIT)}</span>.
            </p>
          )}
          <div
            className="mt-md overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Rows behind this number"
          >
            <table className="table min-w-[640px]">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Who</th>
                  <th scope="col">What</th>
                  <th scope="col">Source</th>
                  <th scope="col" className="text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.rows.map((r, i) => (
                  <tr key={`${r.id}-${i}`}>
                    <td className="whitespace-nowrap">{r.date ?? '—'}</td>
                    <td>{r.who || '—'}</td>
                    <td className="text-ink-2">{r.what}</td>
                    <td className="text-ink-2">{r.source}</td>
                    <td className="num text-right">{cents(r.amount)}</td>
                  </tr>
                ))}
                {shown.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-sm text-muted">
                      No rows match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <nav aria-label="Pages" className="mt-md flex items-center justify-between gap-sm text-sm">
            <span className="text-muted">
              Page <span className="num">{shown.page + 1}</span> of <span className="num">{shown.pages}</span>{' '}
              · <span className="num">{count(filtered.length)}</span> rows
            </span>
            <span className="flex gap-xs">
              <button
                type="button"
                className="btn btn-sm"
                disabled={shown.page === 0}
                onClick={() => setPage(shown.page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={shown.page + 1 >= shown.pages}
                onClick={() => setPage(shown.page + 1)}
              >
                Next
              </button>
            </span>
          </nav>
        </section>
      )}
    </div>
  );
}
