'use client';
/**
 * Nova's base pieces (S2.2.2), ported from the Nova frontend's `components/ui.tsx` with its look kept.
 * Changes from the demo: "Trace to source" is a callback, and nothing reads Nova's demo state.
 */
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import clsx from 'clsx';
import { ChevronDown, X } from 'lucide-react';

export function Panel({
  children,
  className,
  nova,
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  /** Where Nova perches when it explains this panel. */
  nova?: string;
  as?: 'section' | 'div' | 'article';
} & HTMLAttributes<HTMLElement>) {
  return (
    <Tag data-nova={nova} className={clsx('panel', className)} {...rest}>
      {children}
    </Tag>
  );
}

/** A section label: the body face a step smaller, sentence case. */
export const Label = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={clsx('label', className)}>{children}</div>
);

const TONE = {
  gain: 'chip-ok',
  warn: 'chip-warn',
  risk: 'chip-bad',
  arc: 'chip-reading',
  person: 'chip-person',
  mute: '',
} as const;

export type Tone = keyof typeof TONE;

export function StatusChip({ tone = 'mute', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={clsx('chip', TONE[tone])}>{children}</span>;
}

/** Counts up once, the first time it renders; shows the final value straight away under reduced motion. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const ran = useRef(false);
  useEffect(() => {
    if (reduce || ran.current) return setShown(value);
    ran.current = true;
    const c = animate(value * 0.6, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => c.stop();
  }, [value, reduce]);
  return <>{format(shown)}</>;
}

/** "Show the math": the run's own math lines, and an optional "Trace to source". */
export function MathReveal({
  lines,
  label = 'Show the math',
  onTrace,
}: {
  lines: string[];
  label?: string;
  onTrace?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="link inline-flex items-center gap-2xs text-sm no-underline"
        aria-expanded={open}
      >
        {open ? 'Hide the math' : label}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={clsx('transition-transform duration-short', open && 'rotate-180')}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <div className="well mt-xs space-y-2xs p-sm text-sm leading-relaxed text-ink-2">
              {lines.map((l) => (
                <div key={l} className="num">
                  {l}
                </div>
              ))}
              {onTrace && (
                <button type="button" onClick={onTrace} className="link mt-xs block text-sm">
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

/** A row of choices; the chosen one on the cool tint. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="seg inline-flex rounded-pill border border-rule bg-paper-3 p-2xs"
    >
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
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

/** What can take keyboard focus inside a dialog. */
const FOCUSABLE =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  // The latest onClose, so a parent re-render (callers pass a new function each time) doesn't re-run the
  // focus effect and pull focus back to Close.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // S9.5.3 (S9 piece F): focus moves into the dialog when it opens, Tab stays inside it, and closing
  // returns focus to what opened it.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close.current();
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => !el.hasAttribute('disabled') && el.tabIndex >= 0,
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const inside = dialog.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('keydown', k);
      opener?.focus();
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-modal grid place-items-center bg-scrim p-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
        >
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={clsx(
              'panel max-h-[88dvh] w-full overflow-y-auto p-lg',
              wide ? 'max-w-3xl' : 'max-w-lg',
            )}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 4, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-md flex items-start justify-between gap-md">
              <h2 className="text-xl">{title}</h2>
              <button
                ref={closeButton}
                type="button"
                onClick={onClose}
                className="icon-btn -mr-xs -mt-xs"
                aria-label="Close"
              >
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

const UnderTitle = createContext<ReactNode>(null);
/** What the app's shell shows under every page's title (the redesign: when the numbers were last read). */
export const UnderTitleProvider = UnderTitle.Provider;

/** The page's head: one heading and a plain sentence; the page name lives in the sidebar and the tab title. */
export function PageHeader({
  title,
  sub,
  right,
  nova,
}: {
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  nova?: string;
}) {
  return (
    <header
      data-nova={nova}
      className="page-head mb-lg flex flex-wrap items-end justify-between gap-x-lg gap-y-md"
    >
      <div className="min-w-0 max-w-3xl">
        <h1 className="max-w-[30ch] text-[1.625rem] leading-[1.2] md:text-[1.875rem]">{title}</h1>
        {sub && <p className="mt-2xs max-w-[64ch] text-[1.0625rem] leading-normal text-ink-2">{sub}</p>}
        {useContext(UnderTitle)}
      </div>
      {right}
    </header>
  );
}
