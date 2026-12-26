'use client';
/**
 * Nova's companion state (S2.2.3, S2.2.7), ported from the Nova frontend: what Nova is saying, its mood,
 * the briefing queue, the console, and the voice switch (on by default, with mute; S2.8.7).
 */
import { create } from 'zustand';
import { hush, speak } from './voice';

export type Mood = 'idle' | 'thinking' | 'speaking' | 'alert';

export interface NovaLine {
  /** What Nova says, in plain English. Every figure in it comes from the run. */
  text: string;
  /** The `data-nova` id of the panel Nova perches beside. */
  anchor?: string;
  /** "Show the math" lines. */
  math?: string[];
  mood?: Mood;
  cta?: { label: string; question?: string; to?: string };
}

export interface Toast {
  id: number;
  text: string;
  tone?: 'gain' | 'warn' | 'arc';
}

interface NovaState {
  mood: Mood;
  line: NovaLine | null;
  queue: NovaLine[];
  step: number;
  /** The founder's own voice choice; what is heard also needs Nova on (`voiceActive`). */
  voiceOn: boolean;
  /**
   * Nova itself on or off (review fix 1, Arnav 6 Dec 2026: "an on/off toggle to activate or deactivate Nova").
   * Off: no orb, no page briefings and no voice; the chat and "Ask Nova" still answer when asked.
   */
  novaOn: boolean;
  autoplay: boolean;
  consoleOpen: boolean;
  /** Pages already briefed this visit; their briefing replays only on "Brief me". */
  briefed: Record<string, true>;
  toasts: Toast[];
  say: (line: NovaLine) => void;
  brief: (lines: NovaLine[]) => void;
  next: () => void;
  dismiss: () => void;
  setMood: (m: Mood) => void;
  toggleVoice: () => void;
  toggleNova: () => void;
  openConsole: (open?: boolean) => void;
  markBriefed: (page: string) => void;
  /** Applies the founder's remembered mute, once the page is in the browser. */
  loadVoiceChoice: () => void;
  toast: (text: string, tone?: Toast['tone']) => void;
}

let speakToken = 0;
let toastId = 0;

/** Nova's voice is on unless the founder muted it; the choice is remembered in this browser (S2.8.7). */
const VOICE_KEY = 'stratiq-voice';
const voiceStartsOn = () => {
  try {
    return typeof window === 'undefined' || localStorage.getItem(VOICE_KEY) !== 'off';
  } catch {
    return true;
  }
};

/** Nova is on unless the founder switched it off; remembered in this browser like the voice. */
const NOVA_KEY = 'stratiq-nova';
const novaStartsOn = () => {
  try {
    return typeof window === 'undefined' || localStorage.getItem(NOVA_KEY) !== 'off';
  } catch {
    return true;
  }
};

/**
 * Whether Nova may speak: her voice follows her (Anshuman's review, 23 Dec 2026, item 01). The voice choice itself
 * is kept while Nova is off, so it comes back with her.
 */
export const voiceActive = (s: Pick<NovaState, 'novaOn' | 'voiceOn'>): boolean => s.novaOn && s.voiceOn;

export const useNova = create<NovaState>((set, get) => ({
  mood: 'idle',
  line: null,
  queue: [],
  step: 0,
  // On for the first paint on server and browser alike; `loadVoiceChoice` applies a remembered mute after.
  voiceOn: true,
  novaOn: true,
  autoplay: true,
  consoleOpen: false,
  briefed: {},
  toasts: [],

  say: (line) => {
    if (!get().novaOn) return;
    const token = ++speakToken;
    set({ line, mood: line.mood ?? 'speaking' });
    const advance = () => {
      if (token !== speakToken) return;
      const s = get();
      set({ mood: line.mood === 'alert' ? 'alert' : 'idle' });
      if (s.autoplay && s.queue.length && s.step < s.queue.length - 1) s.next();
    };
    if (voiceActive(get())) speak(line.text).then(() => setTimeout(advance, 900));
    // Without voice, hold each line long enough to read it.
    else setTimeout(advance, Math.min(9000, 1800 + line.text.length * 42));
  },

  brief: (lines) => {
    if (!lines.length || !get().novaOn) return;
    set({ queue: lines, step: 0 });
    get().say(lines[0]!);
  },

  next: () => {
    const { queue, step } = get();
    if (step < queue.length - 1) {
      set({ step: step + 1 });
      get().say(queue[step + 1]!);
    } else get().dismiss();
  },

  dismiss: () => {
    speakToken++;
    hush();
    set({ line: null, queue: [], step: 0, mood: 'idle' });
  },

  setMood: (mood) => set({ mood }),

  toggleVoice: () => {
    if (!get().novaOn) return; // off with Nova: nothing to switch
    const on = !get().voiceOn;
    if (!on) hush();
    try {
      localStorage.setItem(VOICE_KEY, on ? 'on' : 'off');
    } catch {
      /* a private window: the choice lasts for this visit */
    }
    set({ voiceOn: on });
  },

  toggleNova: () => {
    const on = !get().novaOn;
    if (!on) get().dismiss();
    try {
      localStorage.setItem(NOVA_KEY, on ? 'on' : 'off');
    } catch {
      /* a private window: the choice lasts for this visit */
    }
    set({ novaOn: on });
  },

  openConsole: (open = true) => {
    if (open) get().dismiss();
    set({ consoleOpen: open });
  },

  loadVoiceChoice: () => set({ voiceOn: voiceStartsOn(), novaOn: novaStartsOn() }),

  markBriefed: (page) => set((s) => ({ briefed: { ...s.briefed, [page]: true } })),

  toast: (text, tone) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3600);
  },
}));

/** `voiceActive` for a component. */
export const useVoiceActive = (): boolean => useNova(voiceActive);
