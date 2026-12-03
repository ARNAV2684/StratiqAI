'use client';
/**
 * The statement table (S2.6.7): rows that fold into groups, a sparkline trend column, the open month in
 * italics, and a range and compare picker ("feels like home": QuickBooks' P&L, simpler). It shows the run's
 * values as they are; a compare column is the run's value for the earlier period, never a sum.
 */
import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';
import { Sparkline } from './charts';
import { cents, monthShort } from './format';
import { Segmented } from './ui';

export interface StatementRow {
  label: string;
  /** One value per month in `months` (cents), from the run. */
  values: (number | null)[];
  /** Rows folded under this one. */
  children?: StatementRow[];
  /** The saved number this row shows each month (`expenses`, `expense_by_category:…`), when it can be opened. */
  metric?: string;
  /** A total row (bold, ruled). */
  total?: boolean;
}

export type Range = '3' | '6' | '12';

export function StatementTable({
  title,
  months,
  rows,
  openMonth,
  followView = false,
  compareMonth = null,
  drill,
}: {
  title: string;
  /** Every month the run has, oldest first (`YYYY-MM`). */
  months: string[];
  rows: StatementRow[];
  /** A month that isn't closed yet, shown in italics. */
  openMonth?: string;
  /**
   * S9 chunk D: the table follows the app's own date range and Compare (the top bar), so it shows every month it
   * is given and none of its own pickers. `compareMonth`, when given, must be `months[0]`: the earlier period,
   * drawn apart as the last column, "(earlier)".
   */
  followView?: boolean;
  compareMonth?: string | null;
  /** Makes a cell clickable to see the rows behind it (S9.3.4): the row's saved number, its month, the cell. */
  drill?: (metric: string, month: string, label: string, cell: ReactNode) => ReactNode;
}) {
  const [range, setRange] = useState<Range>('6');
  const [ownCompare, setCompare] = useState<'off' | 'prev'>('off');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Following the top bar: the range's months are all given, and the earlier month (if any) comes first.
  const lead = followView && compareMonth ? 1 : 0;
  const n = followView ? months.length - lead : Number(range);
  const compare = followView ? (lead ? 'prev' : 'off') : ownCompare;
  const shown = months.slice(-n);
  const offset = months.length - n;
  const prevMonths = followView ? months.slice(0, lead) : months.slice(Math.max(0, offset - n), offset);

  const row = (r: StatementRow, depth: number): ReactNode[] => {
    const vals = r.values.slice(-n);
    const prev = followView ? r.values.slice(0, lead) : r.values.slice(Math.max(0, offset - n), offset);
    const isOpen = open[r.label] ?? false;
    return [
      <tr key={`${depth}-${r.label}`} className={clsx(r.total && 'font-medium')}>
        <th
          scope="row"
          className={clsx('text-left font-normal', r.total && 'font-medium')}
          style={{ paddingLeft: 8 + depth * 16 }}
        >
          {r.children?.length ? (
            <button
              type="button"
              className="inline-flex items-center gap-2xs text-ink hover:text-accent"
              aria-expanded={isOpen}
              onClick={() => setOpen((o) => ({ ...o, [r.label]: !isOpen }))}
            >
              <ChevronRight
                size={14}
                aria-hidden="true"
                className={clsx('transition-transform duration-short', isOpen && 'rotate-90')}
              />
              {r.label}
            </button>
          ) : (
            <span className="text-ink-2">{r.label}</span>
          )}
        </th>
        {vals.map((v, i) => (
          <td
            key={shown[i]}
            className={clsx('num text-right', shown[i] === openMonth && 'italic text-muted')}
          >
            {r.metric && drill && shown[i] ? drill(r.metric, shown[i]!, r.label, cents(v)) : cents(v)}
          </td>
        ))}
        {compare === 'prev' && (
          <td className="num text-right text-muted">
            {r.metric && drill && prevMonths.at(-1)
              ? drill(r.metric, prevMonths.at(-1)!, r.label, cents(prev.at(-1) ?? null))
              : cents(prev.at(-1) ?? null)}
          </td>
        )}
        <td className="w-[110px]">
          {/* A month with nothing saved is left out of the trend, never drawn as zero. */}
          <Sparkline data={vals.filter((v): v is number => v !== null)} width={96} height={22} />
        </td>
      </tr>,
      ...(isOpen && r.children ? r.children.flatMap((c) => row(c, depth + 1)) : []),
    ];
  };

  return (
    <section className="panel p-lg">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 className="text-lg">{title}</h2>
        {!followView && (
          <div className="flex flex-wrap items-center gap-xs">
            <Segmented
              label="Range"
              size="sm"
              value={range}
              onChange={setRange}
              options={[
                { id: '3', label: '3 months' },
                { id: '6', label: '6 months' },
                { id: '12', label: '12 months' },
              ]}
            />
            <Segmented
              label="Compare"
              size="sm"
              value={compare}
              onChange={setCompare}
              options={[
                { id: 'off', label: 'No compare' },
                { id: 'prev', label: 'Previous period' },
              ]}
            />
          </div>
        )}
      </div>
      <div className="relative mt-md overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
        <table className="table min-w-[640px]">
          <thead>
            <tr>
              <th scope="col" className="text-left">
                <span className="visually-hidden">Line</span>
              </th>
              {shown.map((m) => (
                <th key={m} scope="col" className={clsx('text-right', m === openMonth && 'italic')}>
                  {monthShort(m)}
                </th>
              ))}
              {compare === 'prev' && (
                <th scope="col" className="text-right">
                  {prevMonths.length ? `${monthShort(prevMonths.at(-1)!)} (earlier)` : 'Earlier'}
                </th>
              )}
              <th scope="col">Trend</th>
            </tr>
          </thead>
          <tbody>{rows.flatMap((r) => row(r, 0))}</tbody>
        </table>
      </div>
      {openMonth && shown.includes(openMonth) && (
        <p className="mt-sm text-xs italic text-muted">
          This month isn't closed yet, so these figures may change.
        </p>
      )}
    </section>
  );
}
