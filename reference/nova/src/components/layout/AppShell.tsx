import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { BellRing, BrainCircuit, CalendarRange, FileText, FlaskConical, Gauge, HeartPulse, Menu, Moon, Plug, Search, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { BRAND, TODAY } from '@/config/brand';
import { ALERTS } from '@/data/alerts';
import { useApp } from '@/state/app';
import { useMode } from '@/state/mode';
import { useNova } from '@/nova/store';

const NAV = [
  { to: '/command', label: 'Command Center', icon: Gauge },
  { to: '/lab', label: 'Decision Lab', icon: FlaskConical },
  { to: '/health', label: 'Health Check', icon: HeartPulse },
  { to: '/forecast', label: 'Cash Forecast', icon: CalendarRange },
  { to: '/alerts', label: 'Alerts', icon: BellRing, badge: true },
  { to: '/memory', label: 'Memory', icon: BrainCircuit },
  { to: '/connections', label: 'Connections', icon: Plug },
  { to: '/report', label: 'Board Report', icon: FileText },
];

function Rail({ onNavigate }: { onNavigate?: () => void }) {
  const done = useApp((s) => s.doneAlerts);
  const open = ALERTS.filter((a) => a.urgency !== 'fyi' && !done.includes(a.id)).length;
  return (
    <nav aria-label="Main" className="flex h-full flex-col px-sm py-md">
      <NavLink to="/command" onClick={onNavigate} aria-label={`${BRAND.product} home`} className="mb-lg flex min-h-[44px] items-center px-sm text-lg font-medium tracking-[-0.02em] text-ink">
        {BRAND.product}
      </NavLink>
      <ul className="space-y-3xs">
        {NAV.map(({ to, label, icon: Icon, badge }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                clsx(
                  'group flex min-h-[40px] items-center gap-sm rounded-pill px-sm text-sm font-medium transition-colors duration-short active:translate-y-px',
                  isActive ? 'bg-paper-2 text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'text-muted hover:bg-paper-2 hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={18} aria-hidden="true" className={clsx('shrink-0', isActive ? 'text-accent' : 'text-muted group-hover:text-ink')} />
                  {label}
                  {badge && open > 0 && (
                    <span className="num ml-auto rounded-chip bg-accent-soft px-xs text-xs text-ink" aria-label={`${open} open`}>
                      {open}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-rule px-sm pt-md">
        <div className="text-sm font-medium text-ink">{BRAND.company}</div>
        <div className="text-xs text-muted">{BRAND.companyBlurb}</div>
        <div className="mt-xs text-xs text-ok">6 sources synced</div>
      </div>
    </nav>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { voiceOn, toggleVoice, openConsole } = useNova();
  const { mode, toggle } = useMode();
  const [q, setQ] = useState('');
  return (
    <header className="no-print sticky top-0 z-nav flex h-16 items-center gap-sm border-b border-rule bg-paper px-md md:px-xl">
      <button type="button" className="icon-btn lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} aria-hidden="true" />
      </button>
      <div className="hidden min-w-0 shrink-0 xl:block">
        <div className="text-sm font-medium text-ink">
          Good {TODAY.getHours() < 12 ? 'morning' : 'afternoon'}, {BRAND.founder}
        </div>
        <div className="flex gap-xs text-xs text-muted">
          <span>{TODAY.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          <span>Books closed thru Oct</span>
        </div>
      </div>

      <form
        data-nova="command-bar"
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
          placeholder={`Ask ${BRAND.assistant} anything, like “Can we afford two engineers?”`}
          className="min-h-[36px] min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          aria-label={`Ask ${BRAND.assistant}`}
          name="ask"
          autoComplete="off"
        />
        <kbd className="hidden whitespace-nowrap rounded-chip border border-rule px-2xs text-xs text-muted sm:block">Ctrl&nbsp;K</kbd>
      </form>

      <div className="flex shrink-0 items-center gap-2xs">
        <button type="button" onClick={() => window.dispatchEvent(new Event('nova:brief'))} className="btn btn-sm hidden sm:inline-flex">
          Brief me
        </button>
        <button type="button" onClick={toggleVoice} className="icon-btn" aria-label={voiceOn ? 'Mute Nova' : 'Unmute Nova'} title={voiceOn ? 'Nova voice on' : 'Nova voice off'}>
          {voiceOn ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        </button>
        <button type="button" onClick={toggle} className="icon-btn" aria-label={mode === 'dark' ? 'Switch to light' : 'Switch to dark'} title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
          {mode === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
        <div className="ml-2xs hidden h-8 w-8 place-items-center rounded-full bg-paper-3 text-sm font-medium text-ink sm:grid" aria-hidden="true">
          {BRAND.founder[0]}
        </div>
      </div>
    </header>
  );
}

function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="no-print pointer-events-none fixed bottom-lg left-1/2 z-toast flex w-[min(520px,calc(100%-32px))] -translate-x-1/2 flex-col items-center gap-xs" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className={clsx('rounded-card border bg-paper-2 px-md py-sm text-sm text-ink', t.tone === 'gain' ? 'border-ok' : t.tone === 'warn' ? 'border-warn' : 'border-rule-2')}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const openConsole = useNova((s) => s.openConsole);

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

  useEffect(() => setMenu(false), [loc.pathname]);

  return (
    <div className="min-h-dvh bg-paper">
      <aside className="no-print fixed bottom-0 left-0 top-0 z-sticky hidden w-[240px] border-r border-rule bg-paper lg:block">
        <Rail />
      </aside>
      <AnimatePresence>
        {menu && (
          <>
            <motion.div className="fixed inset-0 z-[390] bg-scrim lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onClick={() => setMenu(false)} />
            <motion.aside className="fixed bottom-0 left-0 top-0 z-modal w-[272px] border-r border-rule bg-paper lg:hidden" initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}>
              <button type="button" className="icon-btn absolute right-sm top-md" onClick={() => setMenu(false)} aria-label="Close menu">
                <X size={18} aria-hidden="true" />
              </button>
              <Rail onNavigate={() => setMenu(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="lg:pl-[240px]">
        <TopBar onMenu={() => setMenu(true)} />
        <main className="mx-auto w-full max-w-[1320px] px-md pb-[176px] pt-xl md:px-xl">{children}</main>
      </div>
      <Toasts />
    </div>
  );
}
