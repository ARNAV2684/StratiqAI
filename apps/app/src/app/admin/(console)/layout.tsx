import Link from 'next/link';
import type { ReactNode } from 'react';
import { IdleSignOut } from '@/components/auth/idle-sign-out';
import { SignOutButton } from '@/components/sign-out-button';
import { requireStaff } from '@/lib/auth/session';
import { TWO_STEP_PATH } from '@/lib/auth/two-step';

const sections = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/leads', label: 'Leads' },
  { href: '/admin/clients', label: 'Clients' },
  { href: '/admin/invites', label: 'Invites' },
  { href: '/admin/emails', label: 'Emails' },
  { href: '/admin/nova-review', label: 'Nova review' },
];

/**
 * The admin console's frame (S3.4.1) and its guard (S3.2.5): active StratiqAI staff only.
 * A signed-out visitor goes to the staff sign-in page; a client is sent back to their own app.
 */
export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const session = await requireStaff();
  return (
    <>
      <IdleSignOut to="admin" />
      <header data-slot="admin-bar" className="bg-ink text-paper">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="font-medium">StratiqAI</span>
            <span className="rounded-chip bg-warn px-xs py-3xs text-xs font-medium text-ink">
              Admin console
            </span>
          </div>
          <nav aria-label="Admin sections" className="flex gap-4 text-sm">
            {sections.map((s) => (
              <Link key={s.href} href={s.href} className="text-paper-3 hover:text-paper">
                {s.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm text-paper-3">
            <span data-slot="staff-identity">
              {session.user.email}, {session.staffRole}
            </span>
            <Link href={TWO_STEP_PATH} className="text-paper underline underline-offset-2">
              Two-step sign-in: {session.twoStepOn ? 'on' : 'off'}
            </Link>
            <SignOutButton to="admin" className="text-sm text-paper underline underline-offset-2" />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </>
  );
}
