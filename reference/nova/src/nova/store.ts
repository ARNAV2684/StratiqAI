import { create } from 'zustand';
import { hush, speak } from './voice';
import type { Answer } from './brain';

export type Mood = 'idle' | 'thinking' | 'speaking' | 'alert';

export interface NovaLine {
  text: string; // what Nova says (plain English)
  title?: string; // small HUD label above the text
  anchor?: string; // data-nova id to fly to
  math?: string[]; // optional "Show the math" lines
  mood?: Mood;
  cta?: { label: string; question?: string; to?: string };
}

export interface ChatMessage {
  id: number;
  from: 'founder' | 'nova';
  text?: string;
  answer?: Answer;
}

interface NovaState {
  mood: Mood;
  line: NovaLine | null;
  queue: NovaLine[];
  step: number;
  voiceOn: boolean;
  autoplay: boolean;
  consoleOpen: boolean;
  chat: ChatMessage[];
  say: (line: NovaLine) => void;
  brief: (lines: NovaLine[]) => void;
  next: () => void;
  dismiss: () => void;
  setMood: (m: Mood) => void;
  toggleVoice: () => void;
  openConsole: (open?: boolean) => void;
  pushChat: (m: Omit<ChatMessage, 'id'>) => void;
}

let speakToken = 0;

export const useNova = create<NovaState>((set, get) => ({
  mood: 'idle',
  line: null,
  queue: [],
  step: 0,
  voiceOn: true,
  autoplay: true,
  consoleOpen: false,
  chat: [],

  say: (line) => {
    const token = ++speakToken;
    set({ line, mood: line.mood ?? 'speaking' });
    if (get().voiceOn) {
      speak(line.text).then(() => {
        if (token !== speakToken) return;
        const s = get();
        set({ mood: line.mood === 'alert' ? 'alert' : 'idle' });
        if (s.autoplay && s.queue.length && s.step < s.queue.length - 1) setTimeout(() => token === speakToken && get().next(), 900);
      });
    } else {
      // Without voice, hold each line long enough to read it.
      const ms = Math.min(9000, 1800 + line.text.length * 42);
      setTimeout(() => {
        if (token !== speakToken) return;
        const s = get();
        set({ mood: 'idle' });
        if (s.autoplay && s.queue.length && s.step < s.queue.length - 1) s.next();
      }, ms);
    }
  },

  brief: (lines) => {
    if (!lines.length) return;
    set({ queue: lines, step: 0 });
    get().say(lines[0]);
  },

  next: () => {
    const { queue, step } = get();
    if (step < queue.length - 1) {
      set({ step: step + 1 });
      get().say(queue[step + 1]);
    } else get().dismiss();
  },

  dismiss: () => {
    speakToken++;
    hush();
    set({ line: null, queue: [], step: 0, mood: 'idle' });
  },

  setMood: (mood) => set({ mood }),

  toggleVoice: () => {
    const on = !get().voiceOn;
    if (!on) hush();
    set({ voiceOn: on });
  },

  openConsole: (open = true) => {
    if (open) get().dismiss();
    set({ consoleOpen: open });
  },

  pushChat: (m) => set((s) => ({ chat: [...s.chat, { ...m, id: s.chat.length + 1 }] })),
}));
