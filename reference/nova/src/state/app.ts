import { create } from 'zustand';
import type { ScenarioId } from '@/engine/projection';
import type { TraceId } from '@/engine/trace';

export type MetricId = 'runway' | 'cash' | 'netBurn' | 'moneyIn' | 'moneyOut' | 'mrr' | 'growth' | 'margin' | 'churn' | 'burnMultiple';

export interface MemoryEntry {
  id: string;
  date: string;
  title: string;
  why: string;
  predicted: string;
  actual?: string;
  accuracy?: 'spot-on' | 'close' | 'off';
  source: 'seed' | 'lab' | 'nova';
}

export interface Toast {
  id: number;
  text: string;
  tone?: 'arc' | 'gain' | 'warn';
}

interface AppState {
  pinned: MetricId[];
  scenario: Exclude<ScenarioId, 'custom'>;
  doneAlerts: string[];
  memory: MemoryEntry[];
  toasts: Toast[];
  briefed: Record<string, boolean>;
  trace: TraceId | null;
  openTrace: (t: TraceId | null) => void;
  setPinned: (p: MetricId[]) => void;
  setScenario: (s: Exclude<ScenarioId, 'custom'>) => void;
  markAlert: (id: string) => void;
  remember: (e: Omit<MemoryEntry, 'id' | 'date'>) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  markBriefed: (page: string) => void;
}

export const SEEDED_MEMORY: MemoryEntry[] = [
  {
    id: 'm4',
    date: 'Sep 2026',
    title: 'Paused LinkedIn ads',
    why: 'Cost per demo booked had tripled since July.',
    predicted: 'Saves ~$3,000/month with little impact on new customers.',
    actual: 'Saved $2,800/month; new customers held at 2 to 3 a month.',
    accuracy: 'spot-on',
    source: 'seed',
  },
  {
    id: 'm3',
    date: 'Aug 2026',
    title: 'Raised prices 8% for new customers',
    why: 'We were the cheapest option in every deal we won.',
    predicted: '+$1,900 monthly subscription income by October, no drop in close rate.',
    actual: '+$2,300 by October; close rate unchanged.',
    accuracy: 'close',
    source: 'seed',
  },
  {
    id: 'm2',
    date: 'Jun 2026',
    title: 'Switched servers to reserved pricing',
    why: 'Usage had become predictable.',
    predicted: 'Saves ~$2,100/month on hosting.',
    actual: 'Saving $2,400/month.',
    accuracy: 'close',
    source: 'seed',
  },
  {
    id: 'm1',
    date: 'Mar 2026',
    title: 'Hired two engineers (Leo, Sam)',
    why: 'Roadmap blocked on integrations customers kept asking for.',
    predicted: 'Months of money left would drop from 19 to ~17; integrations would lift growth within 4 months.',
    actual: 'Runway landed at 17.2 months; growth rose from 4.2% to 4.9% a month.',
    accuracy: 'spot-on',
    source: 'seed',
  },
];

let toastId = 0;

export const useApp = create<AppState>((set) => ({
  pinned: ['runway', 'cash', 'netBurn', 'moneyIn'],
  scenario: 'base',
  doneAlerts: [],
  memory: SEEDED_MEMORY,
  toasts: [],
  briefed: {},
  trace: null,
  openTrace: (trace) => set({ trace }),
  setPinned: (pinned) => set({ pinned }),
  setScenario: (scenario) => set({ scenario }),
  markAlert: (id) => set((s) => ({ doneAlerts: s.doneAlerts.includes(id) ? s.doneAlerts : [...s.doneAlerts, id] })),
  remember: (e) =>
    set((s) => ({
      memory: [{ ...e, id: `u${Date.now()}`, date: 'Today' }, ...s.memory],
    })),
  toast: (text, tone = 'arc') => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
  },
  markBriefed: (page) => set((s) => ({ briefed: { ...s.briefed, [page]: true } })),
}));
