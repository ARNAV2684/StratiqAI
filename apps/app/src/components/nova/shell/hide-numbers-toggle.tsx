'use client';
/**
 * The eye button in the top bar (S9.1.4). Arnav, 30 Nov 2026: "Eye button, remembered": one click blurs
 * every number on every page, and the choice stays on this computer. The root layout sets it on <html> from
 * the cookie before the page paints; this button only flips it.
 */
import { useSyncExternalStore } from 'react';
import { Eye, EyeOff } from '@stratiq/ui/nova/kit';
import { track } from '@/lib/analytics/events';
import { setNumbersHidden } from '@/lib/shell/hide-numbers';

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const read = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.hideNumbers !== undefined;

export function useNumbersHidden(): [boolean, (hidden: boolean) => void] {
  const hidden = useSyncExternalStore(subscribe, read, () => false);
  return [
    hidden,
    (next: boolean) => {
      setNumbersHidden(next);
      // S9.5.5: only that it was switched, on or off.
      track({ name: 'numbers_hidden', on: next });
      listeners.forEach((l) => l());
    },
  ];
}

export function HideNumbersToggle() {
  const [hidden, setHidden] = useNumbersHidden();
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => setHidden(!hidden)}
      aria-pressed={hidden}
      aria-label="Hide numbers"
      title={hidden ? 'Numbers are hidden. Click to show them' : 'Hide numbers, for screen sharing'}
      data-slot="hide-numbers"
    >
      {hidden ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
    </button>
  );
}
