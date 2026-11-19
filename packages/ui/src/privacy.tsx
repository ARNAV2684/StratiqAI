'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { cx } from './cx';

/**
 * Privacy blur (S2.4.5): one switch hides every number, for screen sharing.
 *
 * How it works: every number on screen is wrapped in <Num> (or carries `data-sq-number`).
 * <PrivacyProvider> puts `data-sq-privacy="on"` on its wrapper, and one CSS rule blurs every
 * marked element inside it. Hidden numbers are also hidden from screen readers.
 */
interface PrivacyState {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  toggle: () => void;
}

const PrivacyContext = createContext<PrivacyState>({
  hidden: false,
  setHidden: () => undefined,
  toggle: () => undefined,
});

export interface PrivacyProviderProps {
  children: ReactNode;
  /** Start hidden. The app passes the remembered choice here. */
  defaultHidden?: boolean;
  /** Called on every change so the app can remember the choice (S9.1.4). */
  onChange?: (hidden: boolean) => void;
}

export function PrivacyProvider({ children, defaultHidden = false, onChange }: PrivacyProviderProps) {
  const [hidden, setHiddenState] = useState(defaultHidden);
  const setHidden = useCallback(
    (next: boolean) => {
      setHiddenState(next);
      onChange?.(next);
    },
    [onChange],
  );
  // Drawers and dialogs render outside this wrapper (in a portal), so the page root carries the
  // flag too. One CSS rule then reaches every marked number, wherever it is drawn.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-sq-privacy', hidden ? 'on' : 'off');
    return () => root.removeAttribute('data-sq-privacy');
  }, [hidden]);
  const value = useMemo(() => ({ hidden, setHidden, toggle: () => setHidden(!hidden) }), [hidden, setHidden]);
  return (
    <PrivacyContext.Provider value={value}>
      <div className="sq-privacy-root" data-sq-privacy={hidden ? 'on' : 'off'}>
        {children}
      </div>
    </PrivacyContext.Provider>
  );
}

export function usePrivacy(): PrivacyState {
  return useContext(PrivacyContext);
}

export interface NumProps {
  children: ReactNode;
  className?: string;
  /** Render as a block (e.g. a whole chart). Default inline. */
  block?: boolean;
}

/** Marks its content as a number: blurred and hidden from screen readers while privacy is on. */
export function Num({ children, className, block }: NumProps) {
  const { hidden } = usePrivacy();
  const Tag = block ? 'div' : 'span';
  return (
    <>
      <Tag className={cx('sq-num', className)} data-sq-number="" aria-hidden={hidden ? true : undefined}>
        {children}
      </Tag>
      {hidden ? <span className="sq-sr-only">Number hidden</span> : null}
    </>
  );
}

/** The top-bar switch. Its label says what a click will do. */
export function PrivacyToggle({ className }: { className?: string }) {
  const { hidden, toggle } = usePrivacy();
  return (
    <button
      type="button"
      className={cx('sq-icon-button', className)}
      aria-pressed={hidden}
      aria-label="Hide numbers"
      title={hidden ? 'Numbers are hidden. Click to show them.' : 'Hide numbers'}
      onClick={toggle}
    >
      <Icon name={hidden ? 'eyeOff' : 'eye'} />
    </button>
  );
}
