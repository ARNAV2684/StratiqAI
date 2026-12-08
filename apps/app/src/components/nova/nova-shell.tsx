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
  ModeToggle,
  NovaCompanion,
  VOICE_SHORTCUT,
  dayLong,
  useNova,
  useVoiceShortcut,
} from '@stratiq/ui/nova';
import { Sky } from '@/components/look/sky';
import { hasRunFacts } from '@/lib/run/company-run';
import { CompanyBanner } from './company-banner';
import { useAppHref, useDataAge, useMaybeRun } from './run-context';
import { DateRangeControl } from './shell/date-range-control';
import { FeedbackButton } from './shell/feedback-button';
import { HideNumbersToggle } from './shell/hide-numbers-toggle';
import { SEARCH_INPUT_ID, ShellSearch } from './shell/shell-search';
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
  // Review fix 17 (6 Dec 2026): Alerts and the Board Report carry "Soon" in the menu.
  { to: '/alerts', label: 'Alerts', icon: BellRing, badge: true, soon: true },
  { to: '/memory', label: 'Memory', icon: BrainCircuit },
  { to: '/connections', label: 'Connections', icon: Plug },
  { to: '/report', label: 'Board Report', icon: FileText, soon: true },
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
  onNavigate,
  signOut,
}: {
  company: string;
  onNavigate?: () => void;
  signOut?: ReactNode;
}) {
  const path = usePathname();
  const run = useMaybeRun();
  const age = useDataAge();
  const appHref = useAppHref();
  // Moving between pages keeps the founder's date range and compare (S9.1.2).
  const href = useViewHref();
  const open = run && hasRunFacts(run) ? run.facts.actions.filter((a) => a.kind === 'problem').length : 0;
  const item = (to: string, label: string, Icon: typeof Gauge, badge = false, soon = false) => {
    const active = path === appHref(to) || path.startsWith(`${appHref(to)}/`);
    return (
      <li key={to}>
        <Link
          href={href(to)}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          className={clsx(
            'group flex min-h-[40px] items-center gap-sm rounded-pill px-sm text-sm font-medium transition-colors duration-short active:translate-y-px',
            active
              ? 'bg-paper-2 text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]'
              : 'text-muted hover:bg-paper-2 hover:text-ink',
          )}
        >
          <Icon
            size={18}
            aria-hidden="true"
            className={clsx('shrink-0', active ? 'text-accent' : 'text-muted group-hover:text-ink')}
          />
          {label}
          {soon && !(badge && open > 0) && (
            <span className="ml-auto rounded-chip bg-paper-3 px-xs text-xs font-normal text-muted">Soon</span>
          )}
          {badge && open > 0 && (
            <span
              className="num ml-auto rounded-chip bg-accent-soft px-xs text-xs text-ink"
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
    <nav aria-label="Main" className="flex h-full flex-col overflow-y-auto px-sm py-md">
      <Link
        href={href('/command')}
        onClick={onNavigate}
        aria-label="StratiqAI home"
        className="mb-lg flex min-h-[44px] items-center gap-xs px-sm text-lg font-medium tracking-[-0.02em] text-ink"
      >
        {/* Polish item 6 (Anshuman, 4 Dec 2026): the StratiqAI mark from the Drive logo folder. */}
        <Image src="/brand/stratiqai-mark.png" alt="" width={28} height={28} priority />
        StratiqAI
      </Link>
      <ul className="space-y-3xs">
        {NAV.map((n) => item(n.to, n.label, n.icon, 'badge' in n, 'soon' in n))}
      </ul>
      <ul className="mt-lg space-y-3xs">{item('/settings', 'Settings', Settings)}</ul>
      <div className="mt-auto border-t border-rule px-sm pt-md">
        <div className="text-sm font-medium text-ink" data-slot="company-name">
          {company}
        </div>
        <div className="text-xs text-muted">QuickBooks and Stripe, read-only</div>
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
        {signOut && <div className="mt-sm">{signOut}</div>}
      </div>
    </nav>
  );
}

/** An on/off switch in the top bar, like Nova's voice. */
function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative h-[18px] w-[32px] shrink-0 rounded-full transition-colors duration-short ${on ? 'bg-[var(--royal)]' : 'bg-rule-2'}`}
    >
      <span
        className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-[left] duration-short ${on ? 'left-[16px]' : 'left-[2px]'}`}
      />
    </span>
  );
}

function TopBar({ founder, onMenu, feedback }: { founder: string; onMenu: () => void; feedback: boolean }) {
  const { voiceOn, toggleVoice, novaOn, toggleNova } = useNova();
  const run = useMaybeRun();
  const age = useDataAge();
  return (
    <header
      data-slot="topbar"
      className="no-print sticky top-0 glass-bar z-nav flex h-16 items-center gap-sm border-b border-rule px-md md:px-xl"
    >
      <button type="button" className="icon-btn lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} aria-hidden="true" />
      </button>
      <div className="hidden min-w-0 shrink-0 2xl:block">
        <div className="text-sm font-medium text-ink">
          {founder === 'there' ? 'Hello there' : `Hello, ${founder}`}
        </div>
        <div className="text-xs text-muted">
          {age ? age.line : run ? `Numbers as of ${dayLong(run.company.data_as_of)}` : ''}
        </div>
      </div>

      <Suspense fallback={null}>
        <ShellSearch pages={MENU_PAGES} />
      </Suspense>

      <div className="flex shrink-0 items-center gap-2xs">
        {feedback && <FeedbackButton />}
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
          className="flex min-h-[36px] items-center gap-xs whitespace-nowrap rounded-pill px-xs text-sm text-ink-2 hover:text-ink"
        >
          <Sparkles size={16} aria-hidden="true" />
          <span aria-hidden="true" className="hidden xl:inline">
            Nova
          </span>
          <Switch on={novaOn} />
        </button>
        {/* Nova's voice as an on/off switch (Arnav, 5 Dec 2026: "Make it a switch"); Shift+M flips it too. */}
        <button
          type="button"
          role="switch"
          aria-checked={voiceOn}
          aria-label="Nova’s voice"
          aria-keyshortcuts={VOICE_SHORTCUT}
          onClick={toggleVoice}
          title={
            voiceOn
              ? `Nova’s voice is on. Press ${VOICE_SHORTCUT} to mute.`
              : `Nova’s voice is off. Press ${VOICE_SHORTCUT} to unmute.`
          }
          data-slot="voice-switch"
          className="flex min-h-[36px] items-center gap-xs whitespace-nowrap rounded-pill px-xs text-sm text-ink-2 hover:text-ink"
        >
          {voiceOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
          <span aria-hidden="true" className="hidden xl:inline">
            Nova’s voice
          </span>
          <Switch on={voiceOn} />
        </button>
        <HideNumbersToggle />
        <ModeToggle />
        <div
          className="ml-2xs hidden h-8 w-8 place-items-center rounded-full bg-paper-3 text-sm font-medium text-ink sm:grid"
          aria-hidden="true"
        >
          {founder === 'there' ? <User size={16} aria-hidden="true" /> : founder[0]?.toUpperCase()}
        </div>
      </div>
    </header>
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
  founder,
  children,
  console: novaConsole,
  signOut,
  isTestCompany = false,
  feedback = false,
}: {
  company: string;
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
  const router = useRouter();
  const href = useViewHref();
  const age = useDataAge();
  const loadVoiceChoice = useNova((s) => s.loadVoiceChoice);
  const novaOn = useNova((s) => s.novaOn);
  const hasChat = useChat() !== null;
  useEffect(() => loadVoiceChoice(), [loadVoiceChoice]);
  useVoiceShortcut({ toast: true }); // Shift+M mutes Nova anywhere in the app (Arnav, 5 Dec 2026)

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById(SEARCH_INPUT_ID)?.focus();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // A new page closes the phone menu.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMenu(false);
  }

  return (
    <div className="min-h-dvh">
      <Sky />
      <a href="#main" className="visually-hidden focus:not-sr-only">
        Skip to content
      </a>
      <aside
        data-slot="sidebar"
        className="no-print fixed bottom-0 left-0 top-0 glass-bar z-sticky hidden w-[240px] border-r border-rule lg:block"
      >
        <Suspense fallback={null}>
          <Rail company={company} signOut={signOut} />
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
              className="fixed bottom-0 left-0 top-0 z-modal w-[272px] border-r border-rule bg-paper lg:hidden"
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
                <Rail company={company} onNavigate={() => setMenu(false)} signOut={signOut} />
              </Suspense>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="lg:pl-[240px]">
        <TopBar founder={founder} onMenu={() => setMenu(true)} feedback={feedback} />
        {/* The date range has its own row under the top bar at every width (Arnav, 8 Dec 2026: the search bar
            overlapped the month dropdown; beside the switches there was no room left for both). On a phone or
            tablet, where the side menu is folded away, the data-age line sits there too (S9 piece F, S9.5.2). */}
        <div
          data-slot="date-range-row"
          className="no-print flex flex-wrap items-center justify-start gap-x-md gap-y-2xs border-b border-rule px-md py-xs sm:justify-end md:px-xl"
        >
          {age && (
            <p data-slot="data-age-row" className="text-xs text-muted sm:mr-auto lg:hidden">
              {age.line}
            </p>
          )}
          <Suspense fallback={null}>
            <DateRangeControl />
          </Suspense>
        </div>
        <CompanyBanner isTestCompany={isTestCompany} />
        <main id="main" className="mx-auto w-full max-w-[1320px] px-md pb-[176px] pt-xl md:px-xl">
          <Suspense fallback={null}>
            <BackLink pages={MENU_PAGES} />
          </Suspense>
          {children}
        </main>
      </div>
      <Toasts />
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      {novaConsole}
      <SaveToMemory />
      <NovaCompanion
        hidden={!novaOn}
        onNavigate={(to) => router.push(href(to))}
        onRemember={hasChat ? openSaveToMemory : undefined}
      />
    </div>
  );
}
