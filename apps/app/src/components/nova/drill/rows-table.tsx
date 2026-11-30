'use client';
/**
 * S9 chunk E · The full table behind a number (S9.3.4): every row, with search, the QuickBooks / Stripe filter,
 * pages, and "Download CSV" of exactly the rows you're looking at (Arnav, 30 Nov 2026). It reads up to 1,000 rows
 * (the read API's page limit) and says so when there are more. Amounts are shown as saved; nothing is added up.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Download, Search } from '@stratiq/ui/nova/kit';
import { PageHeader, Segmented, cents, count } from '@stratiq/ui/nova';
import { filterRows, pageOf, toCsv, type RowFilter } from '@/lib/drill/table';
import { drillUrl, savedText, usePracticeRows, type DrillResponse } from './drill';
import { useViewHref } from '../shell/view-href';

const PAGE = 25;
const LIMIT = 1000;

export function RowsTable() {
  const params = useSearchParams();
  const practice = usePracticeRows();
  const href = useViewHref();
  const key = {
    metric: params.get('metric') ?? '',
    period: params.get('period') ?? '',
    scenario: params.get('scenario') ?? '',
  };
  const label = params.get('label') ?? 'This number';
  const url = drillUrl(key, practice, 0, LIMIT);
  const [data, setData] = useState<DrillResponse | null>(null);
  const [filter, setFilter] = useState<RowFilter>({ search: '', source: 'all' });
  const [page, setPage] = useState(0);

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => r.json() as Promise<DrillResponse>)
      .then((d) => live && setData(d))
      .catch(
        () =>
          live &&
          setData({
            ok: false,
            message: 'The rows couldn’t be read.',
            result: null,
            parents: [],
            total: 0,
            rows: [],
          }),
      );
    return () => {
      live = false;
    };
  }, [url]);

  const filtered = useMemo(() => filterRows(data?.rows ?? [], filter), [data, filter]);
  const shown = pageOf(filtered, page, PAGE);
  const set = (f: Partial<RowFilter>) => {
    setFilter((old) => ({ ...old, ...f }));
    setPage(0);
  };

  const download = () => {
    const blob = new Blob([toCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rows-${key.metric.replace(/[^a-z0-9]+/gi, '-')}-${key.period}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div>
      <Link
        href={href('/command')}
        className="mb-md inline-flex items-center gap-2xs text-sm text-ink-2 hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Back
      </Link>
      <PageHeader
        title={label}
        sub={
          data?.result ? (
            <>
              <span className="num">{savedText(data.result)}</span>, from{' '}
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
          {data.total > data.rows.length && (
            <p className="mt-sm text-xs text-muted">
              Showing the first <span className="num">{count(data.rows.length)}</span> of{' '}
              <span className="num">{count(data.total)}</span> rows.
            </p>
          )}
          <div className="mt-md overflow-x-auto">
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
                {shown.rows.map((r) => (
                  <tr key={r.id}>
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
