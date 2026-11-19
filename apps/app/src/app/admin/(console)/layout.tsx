import Link from 'next/link';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/components/sign-out-button';
import { requireStaff } from '@/lib/auth/session';

const sections = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/leads', label: 'Leads' },
  { href: '/admin/clients', label: 'Clients' },
  { href: '/admin/invites', label: 'Invites' },
  { href: '/admin/emails', label: 'Emails' },
];

/**
 * The admin console's frame (S3.4.1) and its guard (S3.2.5): active StratiqAI staff only.
 * A signed-out visitor goes to the staff sign-in page; a client is sent back to their own app.
 */
export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const session = await requireStaff();
  return (
    <>
      <header data-slot="admin-bar" className="bg-slate-900 text-slate-100">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold">StratiqAI</span>
            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-900">
              Admin
            </span>
          </div>
          <nav aria-label="Admin sections" className="flex gap-4 text-sm">
            {sections.map((s) => (
              <Link key={s.href} href={s.href} className="text-slate-300 hover:text-white">
                {s.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm text-slate-300">
            <span data-slot="staff-identity">
              {session.user.email} · {session.staffRole}
            </span>
            <SignOutButton to="admin" className="text-sm text-slate-100 underline underline-offset-2" />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </>
  );
}
