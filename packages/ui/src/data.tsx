'use client';

import { useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Num } from './privacy';
import { Sparkline } from './charts';
import { cx } from './cx';

/* ---------------------------------------------------------------- Status pill */

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral' | 'practice';

export interface StatusPillProps {
  tone?: Tone;
  children: ReactNode;
  icon?: IconName;
  className?: string;
}

/** A small label for a state: "Connected", "High", "Skipped". The word carries the meaning, not the colour. */
export function StatusPill({ tone = 'neutral', children, icon, className }: StatusPillProps) {
  return (
    <span className={cx('sq-pill', `sq-pill--${tone}`, className)}>
      {icon ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- Chip */

export interface ChipProps {
  children: ReactNode;
  /** For filter chips: is this filter on? Renders a toggle button. */
  selected?: boolean;
  onClick?: () => void;
  icon?: IconName;
  /** Extra words for screen readers, e.g. "Source". */
  srPrefix?: string;
  className?: string;
}

/**
 * A chip. With `selected` it is a filter toggle. With only `onClick` it is a plain button,
 * used for source chips and memory chips in AI CFO answers. With neither it is a label.
 */
export function Chip({ children, selected, onClick, icon, srPrefix, className }: ChipProps) {
  const body = (
    <>
      {icon ? <Icon name={icon} size={12} /> : null}
      {srPrefix ? <span className="sq-sr-only">{srPrefix}: </span> : null}
      {children}
    </>
  );
  if (!onClick) return <span className={cx('sq-chip', className)}>{body}</span>;
  return (
    <button
      type="button"
      className={cx('sq-chip sq-chip--button', className)}
      aria-pressed={selected === undefined ? undefined : selected}
      onClick={onClick}
    >
      {body}
    </button>
  );
}

/* ---------------------------------------------------------------- Metric card */

export interface MetricComparison {
  /** The change as finished text: "+5.5%", "−$2,100". */
  delta: string;
  direction: 'up' | 'down' | 'flat';
  /** Is this change good news? Up is not always good (burn going up is bad). */
  tone: 'good' | 'bad' | 'neutral';
  /** What it is compared with. Default "vs previous period". */
  label?: string;
}

export interface MetricCardProps {
  /** Plain English first: "Cash in the bank". */
  label: string;
  /** The technical name second: "Available Cash". */
  term?: string;
  /** The finished value as text: "$412,600". The card never calculates. */
  value: string;
  /** Small text right under the value, e.g. "as of 31 Oct 2026". */
  caption?: ReactNode;
  /** Shown only when "Compare to previous period" is on: pass undefined to hide it. */
  comparison?: MetricComparison;
  /** A finished series for the small trend line. */
  sparkline?: number[];
  /** What the sparkline shows, for screen readers: "Cash, last 12 months". */
  sparklineLabel?: string;
  /** A second figure beside the main one, e.g. current runway next to projected runway. */
  secondary?: ReactNode;
  /** Opens the rows behind the number. */
  onMoreDetails?: () => void;
  moreDetailsLabel?: string;
  /** The Explain pattern, or any footer content. */
  footer?: ReactNode;
  /** The headline card is larger: projected runway on Home. */
  headline?: boolean;
  /** The label's heading level, so the card fits the page's outline. Defaults to 3. */
  headingLevel?: 2 | 3 | 4;
  loading?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  term,
  value,
  caption,
  comparison,
  sparkline,
  sparklineLabel,
  secondary,
  onMoreDetails,
  moreDetailsLabel = 'More details',
  footer,
  headline,
  headingLevel = 3,
  loading,
  className,
}: MetricCardProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  if (loading) {
    return (
      <section
        className={cx('sq-card sq-metric', className)}
        aria-busy="true"
        aria-label={`${label}, loading`}
      >
        <span className="sq-skeleton" style={{ width: '45%' }} />
        <span className="sq-skeleton sq-skeleton--tall" style={{ width: '70%' }} />
        <span className="sq-skeleton" style={{ width: '55%' }} />
      </section>
    );
  }
  return (
    <section
      className={cx('sq-card sq-metric', headline && 'sq-metric--headline', className)}
      aria-labelledby={titleId}
      data-metric={term ?? label}
    >
      <div className="sq-metric__head">
        <Heading className="sq-metric__label" id={titleId}>
          {label}
          {term ? <span className="sq-metric__term"> · {term}</span> : null}
        </Heading>
      </div>
      <div className="sq-metric__body">
        <div>
          <p className="sq-metric__value">
            <Num>{value}</Num>
          </p>
          {caption ? <p className="sq-metric__caption">{caption}</p> : null}
          {comparison ? (
            <p className={cx('sq-metric__delta', `sq-metric__delta--${comparison.tone}`)}>
              {comparison.direction === 'flat' ? null : (
                <Icon name={comparison.direction === 'up' ? 'arrowUp' : 'arrowDown'} size={14} />
              )}
              <span className="sq-sr-only">
                {comparison.direction === 'up'
                  ? 'Up '
                  : comparison.direction === 'down'
                    ? 'Down '
                    : 'No change '}
              </span>
              <Num>{comparison.delta}</Num>
              <span className="sq-metric__delta-label"> {comparison.label ?? 'vs previous period'}</span>
            </p>
          ) : null}
        </div>
        {sparkline && sparkline.length > 1 ? (
          <Num block className="sq-metric__spark">
            <Sparkline values={sparkline} label={sparklineLabel ?? `${label} trend`} />
          </Num>
        ) : null}
      </div>
      {secondary ? <div className="sq-metric__secondary">{secondary}</div> : null}
      {footer ? <div className="sq-metric__footer">{footer}</div> : null}
      {onMoreDetails ? (
        <button type="button" className="sq-link-button sq-metric__more" onClick={onMoreDetails}>
          {moreDetailsLabel}
          <span className="sq-sr-only"> about {term ?? label}</span>
          <Icon name="chevronRight" size={14} />
        </button>
      ) : null}
    </section>
  );
}

/* ---------------------------------------------------------------- Data table */

export interface Column<Row> {
  key: string;
  header: string;
  /** The cell as text or a number. Used for search, sorting and the CSV export. */
  value: (row: Row) => string | number;
  /** The cell on screen. Defaults to `value`. Give finished, formatted text. */
  render?: (row: Row) => ReactNode;
  /** A number column: right-aligned, tabular figures, hidden by the privacy toggle. */
  numeric?: boolean;
  sortable?: boolean;
  /** Leave this column out of search. */
  noSearch?: boolean;
}

export interface TableFilter<Row> {
  id: string;
  label: string;
  predicate: (row: Row) => boolean;
}

export interface DataTableProps<Row> {
  /** Names the table for screen readers and titles the export. */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  getRowId: (row: Row) => string;
  /** Show the search box. Default true. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Filter chips. Rows must pass every selected chip. */
  filters?: TableFilter<Row>[];
  /** Rows per page. Default 10. 0 turns paging off. */
  pageSize?: number;
  /** File name for "Export CSV" (without .csv). Leave out to hide the button. */
  exportFileName?: string;
  onRowClick?: (row: Row) => void;
  /** What a row click does, for screen readers: "View invoice". */
  rowActionLabel?: (row: Row) => string;
  emptyMessage?: string;
  /** Extra controls in the toolbar. */
  toolbar?: ReactNode;
}

/** Builds CSV text from the visible columns and the given rows. Exported for tests. */
export function toCsv<Row>(columns: Column<Row>[], rows: Row[]): string {
  const cell = (v: string | number) => {
    const text = String(v);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => cell(c.value(row))).join(','));
  return lines.join('\r\n');
}

function downloadCsv(fileName: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  getRowId,
  searchable = true,
  searchPlaceholder = 'Search',
  filters = [],
  pageSize = 10,
  exportFileName,
  onRowClick,
  rowActionLabel,
  emptyMessage = 'No rows match.',
  toolbar,
}: DataTableProps<Row>) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const selected = filters.filter((f) => active.includes(f.id));
    let out = rows.filter((row) => {
      if (!selected.every((f) => f.predicate(row))) return false;
      if (!q) return true;
      return columns.some((c) => !c.noSearch && String(c.value(row)).toLowerCase().includes(q));
    });
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col) {
        const sign = sort.dir === 'asc' ? 1 : -1;
        out = [...out].sort((a, b) => {
          const va = col.value(a);
          const vb = col.value(b);
          if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sign;
          return String(va).localeCompare(String(vb)) * sign;
        });
      }
    }
    return out;
  }, [rows, columns, filters, active, query, sort]);

  const pageCount = pageSize > 0 ? Math.max(1, Math.ceil(visible.length / pageSize)) : 1;
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = pageSize > 0 ? visible.slice(safePage * pageSize, (safePage + 1) * pageSize) : visible;
  const first = visible.length === 0 ? 0 : safePage * (pageSize || 0) + 1;
  const last = pageSize > 0 ? Math.min(visible.length, (safePage + 1) * pageSize) : visible.length;

  const toggleFilter = (id: string) => {
    setPage(0);
    setActive((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };
  const toggleSort = (key: string) =>
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  return (
    <div className="sq-table">
      <div className="sq-table__toolbar">
        {searchable ? (
          <div className="sq-search sq-search--table">
            <Icon name="search" size={16} />
            <input
              type="search"
              aria-label={`Search ${caption}`}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
        ) : null}
        {filters.length > 0 ? (
          <div className="sq-table__filters" role="group" aria-label="Filters">
            {filters.map((f) => (
              <Chip key={f.id} selected={active.includes(f.id)} onClick={() => toggleFilter(f.id)}>
                {f.label}
              </Chip>
            ))}
          </div>
        ) : null}
        <div className="sq-table__tools">
          {toolbar}
          {exportFileName ? (
            <button
              type="button"
              className="sq-button sq-button--secondary sq-button--sm"
              onClick={() => downloadCsv(exportFileName, toCsv(columns, visible))}
            >
              <Icon name="download" size={16} /> Export CSV
            </button>
          ) : null}
        </div>
      </div>
      <div className="sq-table__scroll" role="region" aria-label={`${caption} table`} tabIndex={0}>
        <table>
          <caption className="sq-sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={c.numeric ? 'sq-table__num' : undefined}
                  aria-sort={
                    sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                >
                  {c.sortable ? (
                    <button type="button" className="sq-table__sort" onClick={() => toggleSort(c.key)}>
                      {c.header}
                      <Icon
                        name={sort?.key === c.key && sort.dir === 'desc' ? 'arrowDown' : 'arrowUp'}
                        size={12}
                        className={sort?.key === c.key ? undefined : 'sq-table__sort-idle'}
                      />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={getRowId(row)} data-clickable={onRowClick ? '' : undefined}>
                {columns.map((c, i) => {
                  const content = c.render ? c.render(row) : c.value(row);
                  const shown = c.numeric ? <Num>{content}</Num> : content;
                  return (
                    <td key={c.key} className={c.numeric ? 'sq-table__num' : undefined}>
                      {i === 0 && onRowClick ? (
                        <button
                          type="button"
                          className="sq-table__rowlink"
                          onClick={() => onRowClick(row)}
                          aria-label={rowActionLabel ? rowActionLabel(row) : undefined}
                        >
                          {shown}
                        </button>
                      ) : (
                        shown
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="sq-table__empty">
                  {emptyMessage}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="sq-table__footer">
        <p role="status" className="sq-table__count">
          {visible.length === 0
            ? 'No rows'
            : `Showing ${first}–${last} of ${visible.length} ${visible.length === 1 ? 'row' : 'rows'}`}
        </p>
        {pageSize > 0 && pageCount > 1 ? (
          <div className="sq-table__pager">
            <button
              type="button"
              className="sq-button sq-button--secondary sq-button--sm"
              onClick={() => setPage(safePage - 1)}
              disabled={safePage === 0}
            >
              Previous
            </button>
            <span>
              Page {safePage + 1} of {pageCount}
            </span>
            <button
              type="button"
              className="sq-button sq-button--secondary sq-button--sm"
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= pageCount - 1}
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Drill-down drawer */

export interface DrillDownDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The metric name: "MRR". */
  title: string;
  /** The finished value: "$17,200". */
  value?: string;
  /** Period, run and data age: "October 2026 · Run #R-0412 · Data as of 31 Oct 2026". */
  meta?: ReactNode;
  children: ReactNode;
  /** Buttons at the bottom, e.g. "Open full table". */
  footer?: ReactNode;
}

/**
 * The rows behind a number, in a panel from the right. Esc closes it, focus is kept inside
 * while it is open and returns to the control that opened it. Full screen on a phone.
 */
export function DrillDownDrawer({
  open,
  onOpenChange,
  title,
  value,
  meta,
  children,
  footer,
}: DrillDownDrawerProps) {
  // Remember what had focus when the drawer opened, so focus can go back there on close.
  // (The drawer is opened by the parent, not by a Radix trigger, so Radix cannot know.)
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  wasOpen.current = open;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sq-overlay" />
        <Dialog.Content
          className="sq-drawer"
          aria-describedby={undefined}
          data-slot="drill-down"
          onCloseAutoFocus={(event) => {
            if (opener.current && opener.current.isConnected) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
        >
          <header className="sq-drawer__head">
            <div>
              <p className="sq-drawer__eyebrow">The rows behind this number</p>
              <Dialog.Title className="sq-drawer__title">{title}</Dialog.Title>
              {value ? (
                <p className="sq-drawer__value">
                  <Num>{value}</Num>
                </p>
              ) : null}
              {meta ? <p className="sq-drawer__meta">{meta}</p> : null}
            </div>
            <Dialog.Close asChild>
              <button type="button" className="sq-icon-button" aria-label="Close">
                <Icon name="close" />
              </button>
            </Dialog.Close>
          </header>
          <div className="sq-drawer__body">{children}</div>
          {footer ? <footer className="sq-drawer__footer">{footer}</footer> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
