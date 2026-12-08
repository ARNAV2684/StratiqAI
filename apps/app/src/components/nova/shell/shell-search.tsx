'use client';
/**
 * The one search (S9.1.3). Arnav, 30 Nov 2026: "One search box": Ctrl K / ⌘K opens it; it finds pages, numbers,
 * customers and vendors, and the last line is always "Ask Nova: …", which opens Nova's chat with the words.
 * Before anything is typed the list holds the pages. Arrows move, Enter opens, Esc closes. Every result keeps
 * the founder's date range and compare.
 *
 * The redesign (step 3, 8 Dec 2026): a pill in the header that opens this list over the page, in groups, with
 * the two header switches (the look, hide numbers) in the list too, as in Arnav's design.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, Search, Sparkles, SunMoon, clsx } from '@stratiq/ui/nova/kit';
import { useMode } from '@stratiq/ui/nova/mode';
import { searchIndex, searchShell, type SearchItem, type SearchPage } from '@/lib/shell/search';
import { useMaybeRun } from '../run-context';
import { useNumbersHidden } from './hide-numbers-toggle';
import { useViewHref } from './view-href';
import { track } from '@/lib/analytics/events';

const GROUP: Record<SearchItem['kind'], string> = {
  page: 'Pages',
  number: 'Numbers',
  customer: 'Customers',
  vendor: 'Vendors',
  ask: 'Ask Nova',
};

interface Row {
  group: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  go: () => void;
}

export function ShellSearch({ pages }: { pages: readonly SearchPage[] }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <button
        ref={opener}
        type="button"
        data-nova="command-bar"
        className="find"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search size={17} aria-hidden="true" className="shrink-0" />
        <span className="sr-only sm:not-sr-only sm:flex-1">Search or ask</span>
        <span className="sr-only"> Nova</span>
        <kbd aria-hidden="true" className="hidden sm:block">
          Ctrl K
        </kbd>
      </button>
      {open && createPortal(<Palette pages={pages} onClose={close} />, document.body)}
    </>
  );
}

function Palette({ pages, onClose }: { pages: readonly SearchPage[]; onClose: () => void }) {
  const run = useMaybeRun();
  const viewHref = useViewHref();
  const router = useRouter();
  const [mode, setMode] = useMode();
  const [hidden, setHidden] = useNumbersHidden();
  const listId = useId();
  const index = useMemo(() => searchIndex(run, pages), [run, pages]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);

  const choose = (item: SearchItem) => {
    // S9.5.5: only which kind of result was picked, never the words typed.
    track({ name: 'search_used', kind: item.kind });
    if (item.kind === 'ask') window.dispatchEvent(new CustomEvent('nova:ask', { detail: item.question }));
    else router.push(viewHref(item.to));
  };
  const switches: Row[] = [
    {
      group: 'Do',
      label: 'Switch between light and dark',
      icon: SunMoon,
      go: () => setMode(mode === 'dark' ? 'light' : 'dark'),
    },
    {
      group: 'Do',
      label: hidden ? 'Show the numbers' : 'Hide the numbers',
      icon: Eye,
      go: () => setHidden(!hidden),
    },
  ];
  const found: Row[] = searchShell(index, q).map((item) => ({
    group: GROUP[item.kind],
    label: item.label,
    hint: 'hint' in item ? item.hint : undefined,
    icon: item.kind === 'ask' ? Sparkles : ArrowRight,
    go: () => choose(item),
  }));
  const words = q.trim().toLowerCase();
  const doing = switches.filter((s) => s.label.toLowerCase().includes(words));
  // "Ask Nova: …" stays the last line, as Arnav asked.
  const rows = words ? [...found.slice(0, -1), ...doing, ...found.slice(-1)] : [...found, ...doing];
  const pick = (row: Row | undefined) => {
    if (!row) return;
    onClose();
    row.go();
  };

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  return (
    <div
      className="pal-back no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pal" role="dialog" aria-modal="true" aria-label="Search or ask Nova">
        <form
          role="search"
          className="pal-in"
          onSubmit={(e) => {
            e.preventDefault();
            pick(rows[active]);
          }}
        >
          <Search size={19} aria-hidden="true" className="shrink-0" />
          <input
            // The dialog is opened by the founder, to type in.
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => (a + 1) % rows.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => (a - 1 + rows.length) % rows.length);
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              } else if (e.key === 'Tab') {
                // The box is the only thing to focus: arrows move through the list.
                e.preventDefault();
              }
            }}
            placeholder="Search pages, numbers, customers, or ask Nova"
            aria-label="Search or ask Nova"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={`${listId}-${active}`}
            name="ask"
            autoComplete="off"
          />
          <kbd>Esc</kbd>
        </form>
        <ul id={listId} role="listbox" aria-label="Search results">
          {rows.map((row, i) => (
            <li
              key={`${row.group}:${row.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              data-group={row.group !== rows[i - 1]?.group ? row.group : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(row);
              }}
              onMouseMove={() => setActive(i)}
            >
              <div className={clsx('pal-row', i === active && 'on')}>
                <row.icon size={17} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{row.label}</span>
                {row.hint && <small>{row.hint}</small>}
              </div>
            </li>
          ))}
        </ul>
        <div className="pal-foot" aria-hidden="true">
          <span>↑ ↓ to move</span>
          <span>Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
