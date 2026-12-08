'use client';
/**
 * The one search box in the top bar (S9.1.3). Arnav, 30 Nov 2026: "One search box": Ctrl K / ⌘K opens it;
 * it finds pages, numbers, customers and vendors, and the last line is always "Ask Nova: …", which opens
 * Nova's chat with the words. Before anything is typed the list holds the pages. Arrows move, Enter opens,
 * Esc closes. Every result keeps the founder's date range and compare.
 */
import { useId, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clsx, Search, Sparkles } from '@stratiq/ui/nova/kit';
import { useNova } from '@stratiq/ui/nova';
import { searchIndex, searchShell, type SearchItem, type SearchPage } from '@/lib/shell/search';
import { useMaybeRun } from '../run-context';
import { useViewHref } from './view-href';
import { track } from '@/lib/analytics/events';

export const SEARCH_INPUT_ID = 'shell-search';

const KIND: Record<SearchItem['kind'], string> = {
  page: 'Page',
  number: 'Number',
  customer: 'Customer',
  vendor: 'Vendor',
  ask: '',
};

export function ShellSearch({ pages }: { pages: readonly SearchPage[] }) {
  const run = useMaybeRun();
  const viewHref = useViewHref();
  const router = useRouter();
  const openConsole = useNova((s) => s.openConsole);
  const listId = useId();
  const index = useMemo(() => searchIndex(run, pages), [run, pages]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const items = useMemo(() => searchShell(index, q), [index, q]);
  const shown = open && items.length > 0;

  const choose = (item: SearchItem) => {
    // S9.5.5: only which kind of result was picked, never the words typed.
    track({ name: 'search_used', kind: item.kind });
    setQ('');
    setOpen(false);
    if (item.kind === 'ask') window.dispatchEvent(new CustomEvent('nova:ask', { detail: item.question }));
    else router.push(viewHref(item.to));
  };

  return (
    <div className="relative mx-auto min-w-0 max-w-[600px] flex-1">
      <form
        data-nova="command-bar"
        role="search"
        className="flex items-center gap-xs overflow-hidden rounded-pill border border-muted bg-paper-3 px-sm transition-colors duration-short focus-within:border-accent"
        onSubmit={(e) => {
          e.preventDefault();
          const item = items[active];
          if (item) choose(item);
          else openConsole(true);
        }}
      >
        <Search size={16} aria-hidden="true" className="shrink-0 text-muted" />
        <input
          id={SEARCH_INPUT_ID}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && items.length) {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % items.length);
            } else if (e.key === 'ArrowUp' && items.length) {
              e.preventDefault();
              setActive((a) => (a - 1 + items.length) % items.length);
            } else if (e.key === 'Escape') {
              if (q) setQ('');
              else e.currentTarget.blur();
              setOpen(false);
            }
          }}
          placeholder="Search pages, numbers, customers, or ask Nova"
          className="min-h-[36px] min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          aria-label="Search, or ask Nova"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown ? `${listId}-${active}` : undefined}
          name="ask"
          autoComplete="off"
        />
        <kbd className="hidden whitespace-nowrap rounded-chip border border-rule px-2xs text-xs text-muted xl:block">
          Ctrl&nbsp;K
        </kbd>
      </form>
      <ul
        id={listId}
        role="listbox"
        aria-label="Search results"
        hidden={!shown}
        className="absolute inset-x-0 top-[calc(100%+6px)] z-modal max-h-[60vh] overflow-y-auto rounded-card border border-rule bg-paper-2 p-2xs shadow-lg"
      >
        {items.map((item, i) => (
          <li
            key={`${item.kind}:${item.label}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Chosen on mouse down, before the box loses focus and the list closes.
            onMouseDown={(e) => {
              e.preventDefault();
              choose(item);
            }}
            onMouseEnter={() => setActive(i)}
            className={clsx(
              'flex min-h-[40px] cursor-pointer items-center gap-sm rounded-pill px-sm text-sm',
              i === active ? 'bg-paper-3 text-ink' : 'text-ink-2',
              item.kind === 'ask' && 'mt-2xs border-t border-rule',
            )}
          >
            {item.kind === 'ask' ? (
              <>
                <Sparkles size={14} aria-hidden="true" className="shrink-0 text-accent" />
                <span className="min-w-0 truncate">{item.label}</span>
              </>
            ) : (
              <>
                <span className="w-[72px] shrink-0 text-xs text-muted">{KIND[item.kind]}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{item.label}</span>
                {'hint' in item && <span className="shrink-0 text-xs text-muted">{item.hint}</span>}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
