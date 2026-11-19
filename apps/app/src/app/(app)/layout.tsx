import Link from 'next/link';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/components/sign-out-button';
import { requireOnboardedMember } from '@/lib/auth/session';

/**
 * App shell placeholder (S1.5.1): a left sidebar and a top bar, the structure founders know
 * from Stripe and QuickBooks. The real shell, rooms and roles arrive in S2 and S9.
 *
 * Guard (S3.2.5): every room needs a signed-in member of a company that has finished onboarding.
 * Signed-out visitors go to sign-in, people mid-onboarding go back to it, staff go to the admin console.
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

export default async function AppShell({ children }: { children: ReactNode }) {
  const session = await requireOnboardedMember();
  return (
    <div className="grid min-h-screen grid-cols-[220px_1fr] grid-rows-[56px_1fr]">
      <aside
        data-slot="sidebar"
        className="row-span-2 flex flex-col border-r border-[var(--sq-color-border)] bg-[var(--sq-color-surface)] p-4"
      >
        <div className="text-lg font-semibold">StratiqAI</div>
        <div className="mb-6 truncate text-xs text-[var(--sq-color-text-muted)]" data-slot="company-name">
          {session.membership.company.name}
        </div>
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
        <div className="ml-auto flex items-center gap-4 text-sm text-[var(--sq-color-text-muted)]">
          <span data-slot="user-email">{session.user.email}</span>
          <SignOutButton />
        </div>
      </header>
      <div data-slot="content">{children}</div>
    </div>
  );
}
