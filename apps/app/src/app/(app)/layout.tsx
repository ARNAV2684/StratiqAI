import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * App shell placeholder (S1.5.1): a left sidebar and a top bar, the structure founders know
 * from Stripe and QuickBooks. The real shell, rooms and roles arrive in S2 and S9.
 */
const rooms = [
  { href: '/home', label: 'Home' },
  { href: '/cash', label: 'Cash & runway' },
  { href: '/revenue', label: 'Revenue' },
  { href: '/spending', label: 'Spending' },
  { href: '/scenarios', label: 'Scenarios' },
  { href: '/ask', label: 'Ask' },
];
const bottom = [
  { href: '/actions', label: 'Action required' },
  { href: '/connections', label: 'Connections' },
  { href: '/settings', label: 'Settings' },
];

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[220px_1fr] grid-rows-[56px_1fr]">
      <aside
        data-slot="sidebar"
        className="row-span-2 flex flex-col border-r border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-4"
      >
        <div className="mb-6 text-lg font-semibold">StratiqAI</div>
        <nav aria-label="Rooms" className="flex flex-col gap-1 text-sm">
          {rooms.map((r) => (
            <Link key={r.href} href={r.href} className="rounded px-2 py-1.5 hover:bg-[var(--sq-color-bg)]">
              {r.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Account" className="mt-auto flex flex-col gap-1 text-sm">
          {bottom.map((r) => (
            <Link key={r.href} href={r.href} className="rounded px-2 py-1.5 hover:bg-[var(--sq-color-bg)]">
              {r.label}
            </Link>
          ))}
        </nav>
      </aside>
      <header
        data-slot="topbar"
        className="flex items-center gap-4 border-b border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] px-6"
      >
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          className="w-72 rounded border border-[var(--sq-color-border)] px-3 py-1.5 text-sm"
        />
        <div className="ml-auto text-sm text-[var(--sq-color-text-muted)]">Date range · Help · Profile</div>
      </header>
      <div data-slot="content">{children}</div>
    </div>
  );
}
