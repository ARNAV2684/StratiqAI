'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  AI_CFO_NAME,
  AppShell,
  Banner,
  DateRangePicker,
  IconButton,
  PRACTICE_BANNER_TEXT,
  PRODUCT_NAME,
  PageHeader,
  PrivacyToggle,
  SearchBox,
  useToast,
} from '@stratiq/ui';
import type { NavItem, NavLinkRenderProps } from '@stratiq/ui';
import { actionItems, company, dataAgeLine } from '../mock-data';
import { ChatThread } from './chat';
import { useAsk, useRange } from './providers';

const openItems = actionItems.filter((a) => a.status === 'Open').length;

const rooms: NavItem[] = [
  { href: '/prototype/home', label: 'Home', icon: 'home' },
  { href: '/prototype/cash', label: 'Cash & runway', icon: 'cash' },
  { href: '/prototype/revenue', label: 'Revenue', icon: 'revenue' },
  { href: '/prototype/spending', label: 'Spending', icon: 'spending' },
  { href: '/prototype/scenarios', label: 'Scenarios', icon: 'scenarios' },
  { href: '/prototype/ask', label: 'Ask', icon: 'ask' },
];
const bottom: NavItem[] = [
  {
    href: '/prototype/actions',
    label: 'Action required',
    icon: 'bell',
    badge: openItems,
    badgeLabel: `${openItems} open items`,
  },
  { href: '/prototype/connections', label: 'Connections', icon: 'plug' },
  { href: '/prototype/settings', label: 'Settings', icon: 'gear' },
];

export const renderNextLink = ({ children, href, ...rest }: NavLinkRenderProps) => (
  <Link href={href} {...rest}>
    {children}
  </Link>
);

function AskPanel() {
  const { open, prefill, closeAsk } = useAsk();
  if (!open) return null;
  return (
    <aside
      aria-label={`Ask the ${AI_CFO_NAME}`}
      data-slot="ask-panel"
      className="fixed inset-0 z-40 flex flex-col gap-3 p-4 md:sticky md:inset-auto md:top-14 md:z-auto md:h-[calc(100vh-56px)] md:w-[380px] md:flex-none"
      style={{ background: 'var(--sq-color-surface)', borderLeft: '1px solid var(--sq-color-border)' }}
    >
      <div className="flex items-center justify-between">
        <h2 className="sq-heading">Ask the {AI_CFO_NAME}</h2>
        <IconButton icon="close" label="Close the Ask panel" onClick={closeAsk} />
      </div>
      <ChatThread key={prefill} compact start={prefill ? 'empty' : 'sample'} prefill={prefill} />
      <Link className="sq-link sq-small" href="/prototype/ask" onClick={closeAsk}>
        Open the full Ask page
      </Link>
    </aside>
  );
}

/** The signed-in frame of the prototype: sidebar rooms, top bar, practice banner, Ask side panel. */
export function RoomsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { range, setRange } = useRange();
  const { open, openAsk, closeAsk } = useAsk();
  const { toast } = useToast();

  return (
    <AppShell
      brand={PRODUCT_NAME}
      nav={rooms}
      bottomNav={bottom}
      currentPath={pathname}
      renderLink={renderNextLink}
      banner={
        <Banner tone="practice">
          {PRACTICE_BANNER_TEXT} · {company.name} · prototype on mock numbers
        </Banner>
      }
      search={
        <SearchBox
          placeholder="Search pages, metrics, customers"
          onSubmit={() =>
            toast('Prototype: search finds pages, metrics, customers, vendors and questions.', {
              tone: 'info',
            })
          }
        />
      }
      actions={
        <>
          <div className="hidden lg:block">
            <DateRangePicker value={range} onChange={setRange} />
          </div>
          <PrivacyToggle />
          <IconButton
            icon="ask"
            label={`Ask the ${AI_CFO_NAME}`}
            aria-expanded={open}
            onClick={() => (open ? closeAsk() : openAsk())}
          />
          <span className="hidden sm:inline-flex">
            <IconButton
              icon="help"
              label="Help"
              onClick={() => toast('Prototype: help opens guides and contact.', { tone: 'info' })}
            />
          </span>
          <IconButton
            icon="bell"
            label="Action required"
            badge={openItems}
            onClick={() => router.push('/prototype/actions')}
          />
          <span className="hidden sm:inline-flex">
            <IconButton
              icon="user"
              label={`Profile: Priya Raman, ${company.name}`}
              onClick={() => router.push('/prototype/settings')}
            />
          </span>
        </>
      }
      aside={<AskPanel />}
    >
      {children}
    </AppShell>
  );
}

/** The header of every room: title, plain line, data age, and the date range on smaller screens. */
export function RoomHeader({
  title,
  description,
  actions,
  eyebrow,
  noRange,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  noRange?: boolean;
}) {
  const { range, setRange } = useRange();
  return (
    <PageHeader
      title={title}
      description={description}
      eyebrow={eyebrow}
      dataAge={dataAgeLine}
      actions={
        <>
          {noRange ? null : (
            <div className="lg:hidden">
              <DateRangePicker value={range} onChange={setRange} />
            </div>
          )}
          {actions}
        </>
      }
    />
  );
}
