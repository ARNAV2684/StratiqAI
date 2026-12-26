'use client';
/**
 * Nova's app shell (S2.2.4), ported from the Nova frontend's AppShell: the left rail, the top bar
 * (Ask Nova, Brief me, voice, Paper or Graphite), toasts, and Nova's companion. The pages are Nova's,
 * plus Revenue and Spending (Arnav, 21 Nov 2026: "Nova's + Revenue, Spending").
 *
 * S9 chunk A: the rail and the top bar show "Data as of … · Last synced …" (S9.4.3), the practice or test
 * banner sits above every page (S9.1.5), and the shell works before a company has any run (no numbers,
 * no alert count). The alert count comes only from a run that carries facts.
 *
 * S9 chunk B (Arnav, 30 Nov 2026): one search box (Ctrl K / ⌘K) over pages, numbers, customers and vendors,
 * with "Ask Nova: …" last (S9.1.3); the date range and "Compare to previous period" in the top bar, kept in
 * the link and carried by every menu link (S9.1.2); the eye button that hides every number (S9.1.4). Every
 * role sees every room (S9.1.1); what a Viewer can't change is greyed out on the page itself.
 *
 * The redesign, step 3 (8 Dec 2026), from Arnav's design: a glass frame round the page, the menu as a glass card,
 * and the header's buttons floating at the top right, beside the page's title. Below 1280 px there is no room for
 * both on one line, so the buttons get their own line above it.
 */
import { AnimatePresence, motion } from '@stratiq/ui/nova/kit';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clsx } from '@stratiq/ui/nova/kit';
import {
  BellRing,
  BrainCircuit,
  CalendarRange,
  FileText,
  FlaskConical,
  Gauge,
  HeartPulse,
  Menu,
  MessageSquare,
  Plug,
  Receipt,
  Settings,
  Sparkles,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
  X,
} from '@stratiq/ui/nova/kit';
import {
  NovaCompanion,
  UnderTitleProvider,
  VOICE_SHORTCUT,
  dayLong,
  useNova,
  useVoiceActive,
  useVoiceShortcut,
} from '@stratiq/ui/nova';
import { LookToggle } from '@/components/look/look-toggle';
import { Sky } from '@/components/look/sky';
import { alertEntries, needsYou } from '@/lib/alerts/alerts';
import { CompanyBanner } from './company-banner';
import { FounderProvider, useAppHref, useDataAge, useMaybeRun } from './run-context';
import { DateRangeControl } from './shell/date-range-control';
import { FeedbackButton } from './shell/feedback-button';
import { HideNumbersToggle } from './shell/hide-numbers-toggle';
import { Switch } from './shell/switch';
import { FreshLine } from './shell/fresh-line';
import { ShellSearch } from './shell/shell-search';
import { useViewHref } from './shell/view-href';
import { PageViews } from './shell/page-views';
import { BackLink } from './shell/back-link';
import { useChat } from './chat/chat-provider';
import { SaveToMemory, openSaveToMemory } from './memory/save-to-memory';

export const NAV = [
  { to: '/command', label: 'Command Center', icon: Gauge },
  // S11.4.1 (Arnav, 2 Dec 2026: "\"Ask Nova\" in the side menu"): the full chat page.
  { to: '/ask', label: 'Ask Nova', icon: MessageSquare },
  { to: '/lab', label: 'Decision Lab', icon: FlaskConical },
  { to: '/health-check', label: 'Health Check', icon: HeartPulse },
  { to: '/forecast', label: 'Cash Forecast', icon: CalendarRange },
  { to: '/revenue', label: 'Revenue', icon: TrendingUp },
  { to: '/spending', label: 'Spending', icon: Receipt },
  // The redesign, step 7: Alerts and the Board Report are live, so "Soon" (review fix 17) is gone.
  { to: '/alerts', label: 'Alerts', icon: BellRing, badge: true },
  { to: '/memory', label: 'Memory', icon: BrainCircuit },
  { to: '/connections', label: 'Connections', icon: Plug },
  { to: '/report', label: 'Board Report', icon: FileText },
  // The redesign, step 8 (9 Dec 2026) added a Visual Lab here; on 10 Dec 2026 its charts moved onto the pages they
  // belong to and the tab went (Arnav: "Visual Labs: remove section"). `/visuals` forwards to Command Center.
] as const;

/**
 * Every page the side menu links to: the rail's rooms and Settings. Search finds the same pages. Each one
 * must exist in the signed-in app, the practice tour and the real-run preview (`menu-links.test.tsx`).
 */
export const MENU_PAGES = [
  ...NAV.map(({ to, label }) => ({ to, label })),
  { to: '/settings', label: 'Settings' },
];

function Rail({
  company,
  switcher,
  onNavigate,
  signOut,
}: {
  company: string;
  switcher?: ReactNode;
  onNavigate?: () => void;
  signOut?: ReactNode;
}) {
  const path = usePathname();
  const run = useMaybeRun();
  const age = useDataAge();
  const appHref = useAppHref();
  // Moving between pages keeps the founder's date range and compare (S9.1.2).
  const href = useViewHref();
  const open = run ? needsYou(alertEntries(run) ?? []).length : 0;
  const item = (to: string, label: string, Icon: typeof Gauge, badge = false) => {
    const active = path === appHref(to) || path.startsWith(`${appHref(to)}/`);
    return (
      <li key={to}>
        <Link
          href={href(to)}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          className={clsx(
            'flex min-h-[40px] items-center gap-sm rounded-pill px-sm text-[0.90625rem] font-medium transition-colors duration-short active:translate-y-px',
            active ? 'bg-[var(--solid)] text-white' : 'text-ink-2 hover:bg-paper-3 hover:text-ink',
          )}
        >
          <Icon size={18} strokeWidth={1.6} aria-hidden="true" className="shrink-0" />
          {label}
          {badge && open > 0 && (
            <span
              className="num ml-auto min-w-[20px] rounded-full bg-[var(--badge)] px-[6px] text-center text-xs leading-[20px] text-[var(--badge-ink)]"
              aria-label={`${open} need you`}
            >
              {open}
            </span>
          )}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Main" className="rail flex h-full flex-col overflow-y-auto px-[14px] pb-md pt-[22px]">
      <Link
        href={href('/command')}
        onClick={onNavigate}
        aria-label="StratiqAI home"
        className="mb-sm flex min-h-[44px] shrink-0 items-center gap-xs px-[10px] text-[1.3125rem] font-bold tracking-[-0.03em] text-ink"
      >
        {/* Polish item 6 (Anshuman, 4 Dec 2026): the StratiqAI mark from the Drive logo folder. */}
        <Image src="/brand/stratiqai-mark.png" alt="" width={28} height={28} priority />
        StratiqAI
      </Link>
      {switcher}
      <ul className="space-y-3xs">{NAV.map((n) => item(n.to, n.label, n.icon, 'badge' in n))}</ul>
      <ul className="mt-auto space-y-3xs pt-md">{item('/settings', 'Settings', Settings)}</ul>
      <div className="mt-sm border-t border-rule px-xs pt-sm">
        <div className="flex items-baseline justify-between gap-xs">
          <div className="min-w-0 truncate text-sm font-medium text-ink" data-slot="company-name">
            {company}
          </div>
          {signOut}
        </div>
        <div className="text-[0.6875rem] leading-normal text-muted">QuickBooks and Stripe, read-only</div>
        {age ? (
          <div data-slot="data-age">
            <div className="mt-xs text-xs text-ok">{age.dataAsOf}</div>
            <div className="mt-2xs text-xs text-muted">{age.lastSynced}</div>
          </div>
        ) : (
          run && (
            <>
              <div className="mt-xs text-xs text-ok">Numbers as of {dayLong(run.company.data_as_of)}</div>
              {run.meta.is_mock && <div className="mt-2xs text-xs text-muted">Sample company data</div>}
            </>
          )
        )}
      </div>
    </nav>
  );
}

function TopBar({ founder, onMenu, feedback }: { founder: string; onMenu: () => void; feedback: boolean }) {
  const openConsole = useNova((n) => n.openConsole);
  const path = usePathname();
  const appHref = useAppHref();
  const href = useViewHref();
  return (
    <header data-slot="topbar" className="tools no-print">
      <button type="button" className="icon-btn lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} aria-hidden="true" />
      </button>
      <span className="flex-1 xl:hidden" />
      <Suspense fallback={null}>
        <ShellSearch pages={MENU_PAGES} />
      </Suspense>
      {path !== appHref('/ask') && (
        <button
          type="button"
          className="btn btn-primary hidden sm:inline-flex"
          onClick={() => openConsole(true)}
        >
          Ask Nova
        </button>
      )}
      {feedback && <FeedbackButton />}
      <HideNumbersToggle />
      <LookToggle />
      <Link
        href={href('/settings')}
        aria-label={founder === 'there' ? 'Settings' : `${founder}, settings`}
        className="avatar hidden sm:grid"
      >
        {founder === 'there' ? <User size={18} aria-hidden="true" /> : founder[0]?.toUpperCase()}
      </Link>
    </header>
  );
}

/** Nova on or off, Nova's voice, and (on the pages with months) the date range. */
function Controls() {
  const { toggleVoice, novaOn, toggleNova } = useNova();
  const voiceOn = useVoiceActive();
  const pill =
    'flex min-h-[36px] items-center gap-xs whitespace-nowrap rounded-full px-xs text-sm text-ink-2 hover:text-ink';
  return (
    <div data-slot="date-range-row" className="controls no-print">
      {novaOn && (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('nova:brief'))}
          className="btn btn-sm hidden sm:inline-flex"
        >
          Brief me
        </button>
      )}
      {/* Review fix 1 (Arnav, 6 Dec 2026): Nova on or off. Off: no orb, no briefings, no voice; chat stays. */}
      <button
        type="button"
        role="switch"
        aria-checked={novaOn}
        aria-label="Nova"
        onClick={toggleNova}
        title={
          novaOn
            ? 'Nova is on: it briefs you on each page. Click to turn it off.'
            : 'Nova is off. Click to turn it back on. You can still ask questions in the chat.'
        }
        data-slot="nova-switch"
        className={pill}
      >
        <Sparkles size={16} aria-hidden="true" />
        <span aria-hidden="true" className="hidden sm:inline xl:hidden min-[90rem]:inline">
          Nova
        </span>
        <Switch on={novaOn} />
      </button>
      {/* Nova's voice as an on/off switch (Arnav, 5 Dec 2026: "Make it a switch"); Shift+M flips it too.
          It goes off with Nova and comes back with her (Anshuman's review, 23 Dec 2026, item 01). */}
      <button
        type="button"
        role="switch"
        aria-checked={voiceOn}
        aria-label="Nova’s voice"
        aria-keyshortcuts={VOICE_SHORTCUT}
        onClick={toggleVoice}
        disabled={!novaOn}
        title={
          !novaOn
            ? 'Turn Nova on to use the voice.'
            : voiceOn
              ? `Nova’s voice is on. Press ${VOICE_SHORTCUT} to mute.`
              : `Nova’s voice is off. Press ${VOICE_SHORTCUT} to unmute.`
        }
        data-slot="voice-switch"
        className={`${pill} disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-ink-2`}
      >
        {voiceOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
        <span aria-hidden="true" className="hidden sm:inline xl:hidden min-[90rem]:inline">
          Voice
        </span>
        <Switch on={voiceOn} />
      </button>
      <Suspense fallback={null}>
        <DateRangeControl />
      </Suspense>
    </div>
  );
}

function Toasts() {
  const toasts = useNova((s) => s.toasts);
  return (
    <div
      className="no-print pointer-events-none fixed bottom-lg left-1/2 z-toast flex w-[min(520px,calc(100%-32px))] -translate-x-1/2 flex-col items-center gap-xs"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className={clsx(
              'rounded-card border bg-paper-2 px-md py-sm text-sm text-ink',
              t.tone === 'gain' ? 'border-ok' : t.tone === 'warn' ? 'border-warn' : 'border-rule-2',
            )}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function NovaShell({
  company,
  switcher,
  founder,
  children,
  console: novaConsole,
  signOut,
  isTestCompany = false,
  feedback = false,
}: {
  company: string;
  /** The company switcher (SEC2.C), under the logo; it shows nothing for someone in one company. */
  switcher?: ReactNode;
  founder: string;
  /** Shows "Send feedback" in the top bar (signed-in people only; the practice tour has none). */
  feedback?: boolean;
  /** `companies.is_test`: shows the test banner (S9.1.5). */
  isTestCompany?: boolean;
  children: ReactNode;
  /** Nova's console (S2.2.7), rendered over the page. */
  console?: ReactNode;
  /** The sign-out control, at the foot of the rail (the practice tour has none). */
  signOut?: ReactNode;
}) {
  const [menu, setMenu] = useState(false);
  const path = usePathname();
  const appHref = useAppHref();
  const router = useRouter();
  const href = useViewHref();
  const loadVoiceChoice = useNova((s) => s.loadVoiceChoice);
  const novaOn = useNova((s) => s.novaOn);
  const hasChat = useChat() !== null;
  useEffect(() => loadVoiceChoice(), [loadVoiceChoice]);
  useVoiceShortcut({ toast: true }); // Shift+M mutes Nova anywhere in the app (Arnav, 5 Dec 2026)

  // A new page closes the phone menu.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMenu(false);
  }

  return (
    <div className="frame">
      <Sky />
      <a href="#main" className="visually-hidden focus:not-sr-only">
        Skip to content
      </a>
      <aside data-slot="sidebar" className="side panel no-print z-sticky hidden lg:block">
        <Suspense fallback={null}>
          <Rail company={company} switcher={switcher} signOut={signOut} />
        </Suspense>
      </aside>
      <AnimatePresence>
        {menu && (
          <>
            <motion.div
              className="fixed inset-0 z-[390] bg-scrim lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setMenu(false)}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed bottom-0 left-0 top-0 z-modal w-[288px] rounded-r-[28px] border-r border-rule bg-paper-2 lg:hidden"
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            >
              <button
                type="button"
                className="icon-btn absolute right-sm top-md"
                onClick={() => setMenu(false)}
                aria-label="Close menu"
              >
                <X size={18} aria-hidden="true" />
              </button>
              <Suspense fallback={null}>
                <Rail
                  company={company}
                  switcher={switcher}
                  onNavigate={() => setMenu(false)}
                  signOut={signOut}
                />
              </Suspense>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="min-w-0">
        <CompanyBanner isTestCompany={isTestCompany} />
        <div className="relative">
          <TopBar founder={founder} onMenu={() => setMenu(true)} feedback={feedback} />
          {/* The date range has its own line at every width (Arnav, 8 Dec 2026: the search bar overlapped the
              month dropdown; beside the switches there was no room left for both). */}
          <Controls />
          <main id="main" className="w-full pb-[176px] pt-md xl:pt-2xs">
            <Suspense fallback={null}>
              <BackLink pages={MENU_PAGES} />
            </Suspense>
            <FounderProvider value={founder}>
              <UnderTitleProvider value={<FreshLine />}>{children}</UnderTitleProvider>
            </FounderProvider>
          </main>
        </div>
      </div>
      <Toasts />
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      {novaConsole}
      <SaveToMemory />
      <NovaCompanion
        // Ask Nova has its own Nova, over the chat.
        hidden={!novaOn || path === appHref('/ask')}
        onNavigate={(to) => router.push(href(to))}
        onRemember={hasChat ? openSaveToMemory : undefined}
      />
    </div>
  );
}
