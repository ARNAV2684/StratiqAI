'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell, Banner, PRODUCT_NAME, SearchBox } from '@stratiq/ui';
import type { NavItem } from '@stratiq/ui';
import { renderNextLink } from '../_components/rooms-shell';

const nav: NavItem[] = [
  { href: '/prototype/admin/leads', label: 'Leads', icon: 'mail' },
  { href: '/prototype/admin/clients', label: 'Clients', icon: 'users' },
  { href: '/prototype/admin/invites', label: 'Invites', icon: 'send' },
  { href: '/prototype/admin/sync', label: 'Sync health', icon: 'sync' },
];

/** The admin console has its own shell: staff only, no date range, no client numbers. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <AppShell
      brand={`${PRODUCT_NAME} admin`}
      nav={[{ href: '/prototype/admin', label: 'Overview', icon: 'home' }, ...nav]}
      navLabel="Admin sections"
      currentPath=""
      // The link renderer marks the current section itself: "Overview" must match exactly,
      // or it would light up on every admin page.
      renderLink={(props) =>
        renderNextLink({
          ...props,
          'aria-current':
            props.href === '/prototype/admin'
              ? pathname === props.href
                ? 'page'
                : undefined
              : pathname.startsWith(props.href)
                ? 'page'
                : undefined,
        })
      }
      banner={<Banner tone="warn">Admin console · staff only · prototype on mock data</Banner>}
      search={<SearchBox placeholder="Search leads and clients" shortcut={false} />}
    >
      {children}
    </AppShell>
  );
}
