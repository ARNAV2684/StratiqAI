'use client';
/**
 * S11.4.1 · Nova's chat, shared by the drawer and the full "Ask Nova" page, so a chat started in one carries on
 * in the other. Questions go to `POST /api/nova/ask` and the answer streams in; earlier chats come from
 * `/api/nova/chats` (the person's own, newest first).
 *
 * The practice tour (`mode="practice"`) asks the practice company, saves nothing on the server, and keeps this
 * visit's chats in memory only.
 *
 * With Nova's voice on, an answer's first two sentences are said aloud as it arrives (polish, 5 Dec 2026;
 * Arnav: "First 2 sentences + play (Recommended)"); a new question, a new or reopened chat, or typing stops it.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { hush, speak, spokenSummary, useNova, voiceActive } from '@stratiq/ui/nova';
import type { ChatMessageView, ChatSummary, NovaAnswer } from '@/lib/nova/chat-types';
import type { Rating } from '@/lib/nova/feedback';
import { HISTORY_TURNS, PRACTICE_TURN_LIMIT } from '@/lib/nova/limits';
import { NOVA_PREFILL, type NovaPrefill } from '@/lib/nova/prefill';
import { askNova } from '@/lib/nova/sse-client';

export type ChatMode = 'member' | 'practice';

export interface ChatLine {
  key: string;
  role: 'user' | 'assistant';
  /** The question, or the answer's checked text (streamed in as it passes the checker). */
  text: string;
  answer: NovaAnswer | null;
  /** Still arriving. */
  pending?: boolean;
  /** Why there is no answer: a limit, a failure. Shown in place of the answer. */
  error?: string;
  /** S11.4.3: an "Ask about this" answer that used numbers saved after the page opened. */
  refreshed?: boolean;
  /** Fix (5 Dec 2026): the first answer in a chat after newer numbers were saved than its earlier answers read. */
  newerSinceChat?: boolean;
  /** S11.4.5: the saved answer's id, for its thumbs; null when nothing was saved (the practice tour). */
  messageId?: string | null;
  /** S11.4.5: the person's earlier thumb on a reopened answer. */
  rating?: Rating | null;
}

/** The saved number an "Ask about this" question is about (S11.4.3). */
export type AskAbout = NovaPrefill['about'];

interface ChatState {
  mode: ChatMode;
  conversationId: string | null;
  lines: ChatLine[];
  /** What Nova is doing right now ("Reading your numbers…"), while it answers. */
  status: string | null;
  busy: boolean;
  chats: ChatSummary[];
  chatsLoaded: boolean;
  /** `about`: the saved number the question is about, when it came from "Ask about this". */
  ask: (question: string, about?: AskAbout | null) => void;
  /**
   * The number "Ask about this" last wrote a question for, handed over once to the box that sends it (Arnav,
   * 2 Dec 2026: "Answer that number, say if it changed": it stays with the question even if it is reworded).
   */
  takeAbout: () => AskAbout | null;
  /** The box was emptied: the question it wrote is gone, so is its number. */
  dropAbout: () => void;
  open: (id: string) => Promise<void>;
  newChat: () => void;
  remove: (id: string) => Promise<boolean>;
  restore: (id: string) => Promise<boolean>;
}

const ChatContext = createContext<ChatState | null>(null);

export function useChat(): ChatState | null {
  return useContext(ChatContext);
}

let seq = 0;
const key = () => `l${++seq}`;

/** The list without one chat: a deleted chat leaves the list at once, before the server answers. */
export const withoutChat = (cs: ChatSummary[], id: string): ChatSummary[] => cs.filter((c) => c.id !== id);

/** The list with a chat back in its place, newest first (Undo). */
export const withChat = (cs: ChatSummary[], c: ChatSummary): ChatSummary[] =>
  cs.some((x) => x.id === c.id)
    ? cs
    : [...cs, c].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

const fromView = (m: ChatMessageView): ChatLine => ({
  key: m.id,
  role: m.role,
  text: m.text,
  answer: m.answer,
  ...(m.role === 'assistant' ? { messageId: m.id, rating: m.rating ?? null } : {}),
});

export function ChatProvider({ mode, children }: { mode: ChatMode; children: ReactNode }) {
  const setMood = useNova((s) => s.setMood);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [chatsLoaded, setChatsLoaded] = useState(mode === 'practice');
  /** How many answers the practice tour has had, so each one is kept in memory once it is in. */
  const [answered, setAnswered] = useState(0);
  // The practice tour's chats, this visit only.
  const practiceChats = useRef(
    new Map<string, { summary: ChatSummary; lines: ChatLine[]; hidden: boolean }>(),
  );
  const abort = useRef<AbortController | null>(null);
  // The open chat and its lines, for callbacks that run after a render (asking, deleting).
  const current = useRef<string | null>(null);
  const shown = useRef<ChatLine[]>([]);
  useEffect(() => {
    current.current = conversationId;
    shown.current = lines;
  }, [conversationId, lines]);
  // Bumped by every open and every question, so a chat that finishes loading late never replaces what the
  // founder has moved on to.
  const latest = useRef(0);
  // Deleting and Undo change the list at once; the server catches up. `hiding` keeps a chat being deleted out
  // of any list read meanwhile, `removed` keeps its row for Undo, and `pending` makes an Undo wait for its delete.
  const hiding = useRef(new Set<string>());
  const removed = useRef(new Map<string, ChatSummary>());
  const pending = useRef(new Map<string, Promise<unknown>>());
  // The number "Ask about this" last wrote a question for, until that question is sent or wiped (S11.4.3).
  const about = useRef<AskAbout | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      about.current = (e as CustomEvent<NovaPrefill>).detail.about;
    };
    window.addEventListener(NOVA_PREFILL, h);
    return () => window.removeEventListener(NOVA_PREFILL, h);
  }, []);
  const takeAbout = useCallback(() => {
    const a = about.current;
    about.current = null;
    return a;
  }, []);
  const dropAbout = useCallback(() => {
    about.current = null;
  }, []);

  const loadChats = useCallback(async () => {
    if (mode === 'practice') {
      setChats(
        [...practiceChats.current.values()]
          .filter((c) => !c.hidden)
          .map((c) => c.summary)
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
      );
      return;
    }
    try {
      const res = await fetch('/api/nova/chats', { cache: 'no-store' });
      const body = (await res.json()) as { ok: boolean; chats?: ChatSummary[] };
      if (body.ok && body.chats) setChats(body.chats.filter((c) => !hiding.current.has(c.id)));
    } catch {
      // The list stays as it was; asking still works.
    } finally {
      setChatsLoaded(true);
    }
  }, [mode]);

  useEffect(() => {
    void loadChats();
  }, [loadChats]);

  const patchLast = (fn: (l: ChatLine) => ChatLine) =>
    setLines((ls) => (ls.length === 0 ? ls : [...ls.slice(0, -1), fn(ls[ls.length - 1]!)]));

  const ask = useCallback(
    (question: string, about?: AskAbout | null) => {
      const text = question.trim();
      if (!text || busy) return;
      const mine = ++latest.current;
      hush();
      /** The answer's first sentences being said aloud, when the voice is on. */
      let spoken: Promise<void> | null = null;
      // The practice tour keeps no chats on the server, so a follow-up carries the visit's earlier turns.
      const history = mode === 'practice' ? practiceHistory(shown.current) : undefined;
      setBusy(true);
      setStatus('Reading your numbers…');
      setMood('thinking');
      setLines((ls) => [
        ...ls,
        { key: key(), role: 'user', text, answer: null },
        { key: key(), role: 'assistant', text: '', answer: null, pending: true },
      ]);
      const controller = new AbortController();
      abort.current = controller;
      const asked = current.current;

      void askNova(
        {
          question: text,
          conversationId: mode === 'member' ? asked : null,
          ...(history ? { history } : {}),
          ...(about ? { about } : {}),
        },
        {
          practice: mode === 'practice',
          signal: controller.signal,
          onEvent(e) {
            // Another chat was opened, or a new one started: these lines aren't on screen any more.
            if (controller.signal.aborted) return;
            if (e.type === 'chat') {
              if (mode === 'member') setConversationId(e.conversationId);
            } else if (e.type === 'status') setStatus(e.message);
            else if (e.type === 'answer_delta') patchLast((l) => ({ ...l, text: l.text + e.text }));
            else if (e.type === 'error') {
              patchLast((l) => ({ ...l, pending: false, error: e.message }));
              if (mode === 'member' && e.conversationId) setConversationId(e.conversationId);
            } else {
              const line = voiceActive(useNova.getState()) ? spokenSummary(e.answer.text) : '';
              if (line) spoken = speak(line);
              patchLast((l) => ({
                ...l,
                pending: false,
                text: e.answer.text,
                answer: e.answer,
                messageId: e.messageId,
                ...(e.refreshed ? { refreshed: true } : {}),
                ...(e.newerSinceChat ? { newerSinceChat: true } : {}),
              }));
              if (mode === 'member' && e.conversationId) setConversationId(e.conversationId);
            }
          },
        },
      ).then((r) => {
        if (controller.signal.aborted) {
          // Another chat was opened, or a new one started: this answer belongs to the chat left behind.
          setBusy(false);
          setStatus(null);
          setMood('idle');
          if (mode === 'member') void loadChats();
          return;
        }
        if (!r.ok) {
          // A refusal, a lost connection, or an answer cut off part-way: say so where the answer would be.
          patchLast((l) => (l.pending ? { ...l, pending: false, error: r.refusal.message } : l));
          setMood('idle');
        } else {
          setMood('speaking');
          // Speaking while the answer is said aloud, or for a moment when the voice is off.
          void (spoken ?? new Promise((r) => setTimeout(r, 1500))).then(() => {
            if (latest.current === mine) setMood('idle');
          });
        }
        setBusy(false);
        setStatus(null);
        abort.current = null;
        if (mode === 'member') void loadChats();
        else setAnswered((n) => n + 1);
      });
    },
    [busy, mode, setMood, loadChats],
  );

  // The practice tour keeps its chat in memory once each answer is in, and the list in step.
  useEffect(() => {
    if (mode !== 'practice' || answered === 0) return;
    const id = savePractice(practiceChats.current, current.current, lines);
    if (id && id !== current.current) setConversationId(id);
    void loadChats();
    // Only when an answer has just come in, not on every line change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);

  const open = useCallback(
    async (id: string) => {
      abort.current?.abort();
      hush();
      const mine = ++latest.current;
      if (mode === 'practice') {
        const c = practiceChats.current.get(id);
        if (!c) return;
        setConversationId(id);
        setLines(c.lines);
        return;
      }
      try {
        const res = await fetch(`/api/nova/chats/${encodeURIComponent(id)}`, { cache: 'no-store' });
        const body = (await res.json()) as { ok: boolean; messages?: ChatMessageView[] };
        // Another chat was opened, or a question asked, while this one loaded.
        if (mine !== latest.current || !body.ok || !body.messages) return;
        setConversationId(id);
        setLines(body.messages.map(fromView));
      } catch {
        // Stays on the chat that was open.
      }
    },
    [mode],
  );

  const newChat = useCallback(() => {
    abort.current?.abort();
    hush();
    latest.current += 1;
    setConversationId(null);
    setLines([]);
    setStatus(null);
  }, []);

  const flip = useCallback(
    async (id: string, hide: boolean): Promise<boolean> => {
      if (mode === 'practice') {
        const c = practiceChats.current.get(id);
        if (!c) return false;
        c.hidden = hide;
        if (hide && current.current === id) newChat();
        await loadChats();
        return true;
      }
      // The list changes now (S11.4.1 test run, 2 Dec 2026: the cloud round trip took about 3 seconds with
      // nothing on screen); a refusal reads the list again, so it shows what the server kept.
      if (hide) {
        const row = chats.find((c) => c.id === id);
        if (row) removed.current.set(id, row);
        hiding.current.add(id);
        setChats((cs) => withoutChat(cs, id));
        if (current.current === id) newChat();
      } else {
        hiding.current.delete(id);
        const row = removed.current.get(id);
        if (row) setChats((cs) => withChat(cs, row));
      }
      const before = pending.current.get(id);
      const request = (async () => {
        await before; // an Undo waits for its delete, so the two never cross on the server
        try {
          const res = await fetch(`/api/nova/chats/${encodeURIComponent(id)}${hide ? '' : '/restore'}`, {
            method: hide ? 'DELETE' : 'POST',
          });
          return res.ok;
        } catch {
          return false;
        }
      })();
      pending.current.set(id, request);
      const ok = await request;
      // An Undo (or a second delete) came after this one: the later one reads the list when it is done.
      if (pending.current.get(id) !== request) return true;
      pending.current.delete(id);
      if (hide) hiding.current.delete(id);
      else if (ok) removed.current.delete(id);
      await loadChats();
      return ok;
    },
    [mode, chats, loadChats, newChat],
  );

  const value = useMemo<ChatState>(
    () => ({
      mode,
      conversationId,
      lines,
      status,
      busy,
      chats,
      chatsLoaded,
      ask,
      takeAbout,
      dropAbout,
      open,
      newChat,
      remove: (id) => flip(id, true),
      restore: (id) => flip(id, false),
    }),
    [
      mode,
      conversationId,
      lines,
      status,
      busy,
      chats,
      chatsLoaded,
      ask,
      takeAbout,
      dropAbout,
      open,
      newChat,
      flip,
    ],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** The practice tour's earlier turns for a follow-up: answered lines only, the newest few, each capped. */
export function practiceHistory(lines: ChatLine[]): { role: 'user' | 'assistant'; text: string }[] {
  return lines
    .filter((l) => !l.pending && !l.error && l.text.trim())
    .map((l) => ({ role: l.role, text: l.text.trim().slice(0, PRACTICE_TURN_LIMIT) }))
    .slice(-HISTORY_TURNS);
}

let practiceSeq = 0;

/** Keep the practice tour's chat in memory after an answer (its title is the first question). */
function savePractice(
  store: Map<string, { summary: ChatSummary; lines: ChatLine[]; hidden: boolean }>,
  id: string | null,
  lines: ChatLine[],
): string | null {
  const first = lines.find((l) => l.role === 'user');
  if (!first) return null;
  const chatId = id ?? `practice-${++practiceSeq}`;
  const was = store.get(chatId);
  store.set(chatId, {
    summary: {
      id: chatId,
      title: was?.summary.title ?? first.text.slice(0, 80),
      lastMessageAt: new Date().toISOString(),
    },
    lines,
    hidden: false,
  });
  return chatId;
}
