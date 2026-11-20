import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ChevronDown, X } from 'lucide-react';
import { useApp } from '@/state/app';
import type { TraceId } from '@/engine/trace';

export function Panel({ children, className, corners: _corners, nova, as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; corners?: boolean; nova?: string; as?: 'section' | 'div' | 'article' } & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag data-nova={nova} className={clsx('panel', className)} {...rest}>
      {children}
    </Tag>
  );
}

/** A section label: the body face a step smaller, sentence case. */
export const HudLabel = ({ children, className }: { children: ReactNode; className?: string }) => <div className={clsx('label', className)}>{children}</div>;

const TONE: Record<string, string> = {
  gain: 'chip-ok',
  warn: 'chip-warn',
  risk: 'chip-bad',
  arc: 'chip-reading',
  mute: '',
};

export function StatusChip({ tone = 'mute', children }: { tone?: keyof typeof TONE; children: ReactNode; dot?: boolean }) {
  return <span className={clsx('chip', TONE[tone])}>{children}</span>;
}

/** Counts up once, the first time it renders. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : value * 0.6);
  const ran = useRef(false);
  useEffect(() => {
    if (reduce || ran.current) return setShown(value);
    ran.current = true;
    const c = animate(value * 0.6, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => c.stop();
  }, [value, reduce]);
  return <>{format(shown)}</>;
}

export function MathReveal({ lines, label = 'Show the math', trace }: { lines: string[]; label?: string; trace?: TraceId }) {
  const [open, setOpen] = useState(false);
  const openTrace = useApp((s) => s.openTrace);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="link inline-flex items-center gap-2xs text-sm no-underline" aria-expanded={open}>
        {open ? 'Hide the math' : label}
        <ChevronDown size={14} aria-hidden="true" className={clsx('transition-transform duration-short', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="well mt-xs space-y-2xs p-sm text-sm leading-relaxed text-ink-2">
              {lines.map((l) => (
                <div key={l} className="num">
                  {l}
                </div>
              ))}
              {trace && (
                <button type="button" onClick={() => openTrace(trace)} className="link mt-xs block text-sm">
                  Trace to source
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A row of chips; the chosen one on the cool tint. */
export function Segmented<T extends string>({ options, value, onChange, size = 'md' }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md' }) {
  return (
    <div role="tablist" className="inline-flex rounded-pill border border-rule bg-paper-3 p-2xs">
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={clsx(
            'whitespace-nowrap rounded-[4px] font-medium transition-colors duration-short active:translate-y-px',
            size === 'sm' ? 'min-h-[28px] px-sm text-xs' : 'min-h-[32px] px-sm text-sm',
            value === o.id ? 'bg-cool-soft text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-modal grid place-items-center bg-scrim p-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={clsx('panel max-h-[88dvh] w-full overflow-y-auto p-lg', wide ? 'max-w-3xl' : 'max-w-lg')}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 4, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-md flex items-start justify-between gap-md">
              <h2 className="text-xl">{title}</h2>
              <button type="button" onClick={onClose} className="icon-btn -mr-xs -mt-xs" aria-label="Close">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The page's head. The page name lives in the sidebar and the tab title, so it is not repeated above the heading. */
export function PageHeader({ eyebrow, title, sub, right, nova }: { eyebrow: string; title: ReactNode; sub?: ReactNode; right?: ReactNode; nova?: string }) {
  useEffect(() => {
    document.title = `${eyebrow.split('·')[0].trim()} · StratiqAI`;
  }, [eyebrow]);
  return (
    <header data-nova={nova} className="mb-xl flex flex-wrap items-end justify-between gap-lg">
      <div className="min-w-0 max-w-3xl">
        <h1 className="max-w-[24ch] text-3xl md:text-[2.5rem]">{title}</h1>
        {sub && <p className="mt-sm max-w-[62ch] text-md text-muted">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

export const fadeUp = {
  hidden: { opacity: 1, y: 0 },
  show: () => ({ opacity: 1, y: 0 }),
};
