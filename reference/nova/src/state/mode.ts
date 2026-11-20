// Light (paper) or dark (graphite). Unset follows the OS; a choice is remembered in this browser only.
import { create } from 'zustand';

export type Mode = 'light' | 'dark';

const KEY = 'stratiq-mode';

const systemMode = (): Mode => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function readStored(): Mode | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

interface ModeState {
  mode: Mode;
  toggle: () => void;
}

export const useMode = create<ModeState>((set, get) => ({
  mode: readStored() ?? systemMode(),
  toggle: () => {
    const mode: Mode = get().mode === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.mode = mode;
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      /* private window: the choice lasts for this visit */
    }
    set({ mode });
  },
}));
