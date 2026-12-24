'use client';
import { useSyncExternalStore } from 'react';
import { setGraphics } from '@/lib/shell/background';

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const read = () => document.documentElement.dataset.graphics !== 'off';

/** Whether background graphics are on, and the switch for them. */
export function useBackgroundGraphics(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => true);
  return [
    on,
    (next: boolean) => {
      setGraphics(next);
      listeners.forEach((l) => l());
    },
  ];
}
