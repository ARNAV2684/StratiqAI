'use client';
/**
 * The date range and "Compare to previous period", in the top bar (S9.1.2). Arnav, 30 Nov 2026: "Top bar,
 * 5 choices"; since 8 Dec 2026 in the row under it. Both live in the link, so a shared link opens the same view and the menu keeps it from page
 * to page. Pages follow the range from chunks C and D. In January, "Year to date" notes that it shows last
 * year (S9 piece F).
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarRange, ChevronDown } from '@stratiq/ui/nova/kit';
import {
  DATE_RANGES,
  parseView,
  rangeNote,
  viewQuery,
  type RangeId,
  type View,
} from '@/lib/shell/date-range';
import { useMaybeRun } from '../run-context';

export function DateRangeControl() {
  const params = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const view = parseView(params);
  const asOf = useMaybeRun()?.company.data_as_of;
  const note = asOf ? rangeNote(view.range, asOf) : null;

  const go = (next: View) => {
    // Keep anything else the page put in its link (e.g. Connections' "?quickbooks=…").
    const q = new URLSearchParams(params.toString());
    q.delete('range');
    q.delete('compare');
    for (const [k, v] of new URLSearchParams(viewQuery(next))) q.set(k, v);
    const query = q.toString();
    router.replace(query ? `${path}?${query}` : path, { scroll: false });
  };

  return (
    <div data-slot="date-range" className="flex min-w-0 flex-wrap items-center gap-x-xs">
      <label className="relative flex items-center">
        <span className="visually-hidden">Date range</span>
        <CalendarRange
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-sm text-muted"
        />
        <select
          value={view.range}
          onChange={(e) => go({ ...view, range: e.target.value as RangeId })}
          className="min-h-[36px] appearance-none rounded-full border border-rule bg-paper-3 py-0 pl-[34px] pr-[32px] text-sm text-ink hover:border-muted focus-visible:border-accent"
        >
          {DATE_RANGES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute right-sm text-muted"
        />
      </label>
      <button
        type="button"
        role="switch"
        aria-checked={view.compare}
        onClick={() => go({ ...view, compare: !view.compare })}
        aria-label="Compare to previous period"
        title="Compare to previous period"
        className="flex min-h-[36px] items-center gap-xs whitespace-nowrap rounded-pill px-xs text-sm text-ink-2 hover:text-ink"
      >
        <span
          aria-hidden="true"
          className={`relative h-[18px] w-[32px] rounded-full transition-colors duration-short ${view.compare ? 'bg-[var(--royal)]' : 'bg-rule-2'}`}
        >
          <span
            className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-[left] duration-short ${view.compare ? 'left-[16px]' : 'left-[2px]'}`}
          />
        </span>
        Compare
        <span className="hidden sm:inline xl:hidden">to previous period</span>
      </button>
      {note && (
        <p role="note" data-slot="range-note" className="basis-full text-xs text-muted">
          {note}
        </p>
      )}
    </div>
  );
}
