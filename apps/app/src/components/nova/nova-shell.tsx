'use client';
/**
 * Nova's app shell (S2.2.4), ported from the Nova frontend's AppShell: the left rail, the top bar
 * (Ask Nova, Brief me, voice, Paper or Graphite), toasts, and Nova's companion. The pages are Nova's,
 * plus Revenue and Spending (Arnav, 21 Nov 2026: "Nova's + Revenue, Spending").
 *
 * S9 chunk A: the rail and the top bar show "Data as of … · Last synced …" (S9.4.3), the practice or test
 * banner sits above every page (S9.1.5), and the shell works before a company has any run (no numbers,
 * no alert count). The alert count comes only from a run that carries facts.
 */
import { AnimatePresence, motion } from '@stratiq/ui/nova/kit';
import { useEffect, useState, type ReactNode } from 'react';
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
  Plug,
  Receipt,
  Search,
  Settings,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from '@stratiq/ui/nova/kit';
import { ModeToggle, NovaCompanion, dayLong, useNova } from '@stratiq/ui/nova';
import { hasRunFacts } from '@/lib/run/company-run';
import { CompanyBanner } from './company-banner';
import { useAppHref, useDataAge, useMaybeRun } from './run-context';

export const NAV = [
  { to: '/command', label: 'Command Center', icon: Gauge },
  { to: '/lab', label: 'Decision Lab', icon: FlaskConical },
  { to: '/health-check', label: 'Health Check', icon: HeartPulse },
  { to: '/forecast', label: 'Cash Forecast', icon: CalendarRange },
  { to: '/revenue', label: 'Revenue', icon: TrendingUp },
  { to: '/spending', label: 'Spending', icon: Receipt },
  { to: '/alerts', label: 'Alerts', icon: BellRing, badge: true },
  { to: '/memory', label: 'Memory', icon: BrainCircuit },
  { to: '/connections', label: 'Connections', icon: Plug },
  { to: '/report', label: 'Board Report', icon: FileText },
] as const;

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
  const href = useAppHref();
  const open = run && hasRunFacts(run) ? run.facts.actions.filter((a) => a.kind === 'problem').length : 0;
  const item = (to: string, label: string, Icon: typeof Gauge, badge = false) => {
    const active = path === href(to) || path.startsWith(`${href(to)}/`);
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
        className="mb-lg flex min-h-[44px] items-center px-sm text-lg font-medium tracking-[-0.02em] text-ink"
      >
        StratiqAI
      </Link>
      <ul className="space-y-3xs">{NAV.map((n) => item(n.to, n.label, n.icon, 'badge' in n))}</ul>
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
              {run.meta.is_mock && <div className="mt-2xs text-xs text-muted">Practice numbers</div>}
            </>
          )
        )}
        {signOut && <div className="mt-sm">{signOut}</div>}
      </div>
    </nav>
  );
}

function TopBar({ founder, onMenu }: { founder: string; onMenu: () => void }) {
  const { voiceOn, toggleVoice, openConsole } = useNova();
  const run = useMaybeRun();
  const age = useDataAge();
  const [q, setQ] = useState('');
  return (
    <header
      data-slot="topbar"
      className="no-print sticky top-0 z-nav flex h-16 items-center gap-sm border-b border-rule bg-paper px-md md:px-xl"
    >
      <button type="button" className="icon-btn lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} aria-hidden="true" />
      </button>
      <div className="hidden min-w-0 shrink-0 xl:block">
        <div className="text-sm font-medium text-ink">Hello, {founder}</div>
        <div className="text-xs text-muted">
          {age ? age.line : run ? `Numbers as of ${dayLong(run.company.data_as_of)}` : ''}
        </div>
      </div>

      <form
        data-nova="command-bar"
        role="search"
        className="mx-auto flex w-full max-w-[600px] items-center gap-xs rounded-pill border border-muted bg-paper-3 px-sm transition-colors duration-short focus-within:border-accent"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) window.dispatchEvent(new CustomEvent('nova:ask', { detail: q }));
          else openConsole(true);
          setQ('');
        }}
      >
        <Search size={16} aria-hidden="true" className="shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask Nova anything, like “Can we afford two engineers?”"
          className="min-h-[36px] min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          aria-label="Ask Nova"
          name="ask"
          autoComplete="off"
        />
        <kbd className="hidden whitespace-nowrap rounded-chip border border-rule px-2xs text-xs text-muted sm:block">
          Ctrl&nbsp;K
        </kbd>
      </form>

      <div className="flex shrink-0 items-center gap-2xs">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('nova:brief'))}
          className="btn btn-sm hidden sm:inline-flex"
        >
          Brief me
        </button>
        <button
          type="button"
          onClick={toggleVoice}
          className="icon-btn"
          aria-label={voiceOn ? 'Turn Nova’s voice off' : 'Turn Nova’s voice on'}
          aria-pressed={voiceOn}
          title={voiceOn ? 'Nova’s voice is on' : 'Nova’s voice is off'}
        >
          {voiceOn ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        </button>
        <ModeToggle />
        <div
          className="ml-2xs hidden h-8 w-8 place-items-center rounded-full bg-paper-3 text-sm font-medium text-ink sm:grid"
          aria-hidden="true"
        >
          {founder[0]?.toUpperCase()}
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
}: {
  company: string;
  founder: string;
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
  const href = useAppHref();
  const openConsole = useNova((s) => s.openConsole);
  const loadVoiceChoice = useNova((s) => s.loadVoiceChoice);
  useEffect(() => loadVoiceChoice(), [loadVoiceChoice]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openConsole(true);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [openConsole]);

  // A new page closes the phone menu.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMenu(false);
  }

  return (
    <div className="min-h-dvh bg-paper">
      <a href="#main" className="visually-hidden focus:not-sr-only">
        Skip to content
      </a>
      <aside
        data-slot="sidebar"
        className="no-print fixed bottom-0 left-0 top-0 z-sticky hidden w-[240px] border-r border-rule bg-paper lg:block"
      >
        <Rail company={company} signOut={signOut} />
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
              <Rail company={company} onNavigate={() => setMenu(false)} signOut={signOut} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="lg:pl-[240px]">
        <TopBar founder={founder} onMenu={() => setMenu(true)} />
        <CompanyBanner isTestCompany={isTestCompany} />
        <main id="main" className="mx-auto w-full max-w-[1320px] px-md pb-[176px] pt-xl md:px-xl">
          {children}
        </main>
      </div>
      <Toasts />
      {novaConsole}
      <NovaCompanion onNavigate={(to) => router.push(href(to))} />
    </div>
  );
}
