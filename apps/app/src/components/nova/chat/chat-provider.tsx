'use client';
/**
 * S11.4.1 · Nova's chat, shared by the drawer and the full "Ask Nova" page, so a chat started in one carries on
 * in the other. Questions go to `POST /api/nova/ask` and the answer streams in; earlier chats come from
 * `/api/nova/chats` (the person's own, newest first).
 *
 * The practice tour (`mode="practice"`) asks the practice company, saves nothing on the server, and keeps this
 * visit's chats in memory only.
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
import { useNova } from '@stratiq/ui/nova';
import type { ChatMessageView, ChatSummary, NovaAnswer } from '@/lib/nova/chat-types';
import { HISTORY_TURNS, PRACTICE_TURN_LIMIT } from '@/lib/nova/limits';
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
}

interface ChatState {
  mode: ChatMode;
  conversationId: string | null;
  lines: ChatLine[];
  /** What Nova is doing right now ("Reading your numbers…"), while it answers. */
  status: string | null;
  busy: boolean;
  chats: ChatSummary[];
  chatsLoaded: boolean;
  ask: (question: string) => void;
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

const fromView = (m: ChatMessageView): ChatLine => ({
  key: m.id,
  role: m.role,
  text: m.text,
  answer: m.answer,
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
      if (body.ok && body.chats) setChats(body.chats);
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
    (question: string) => {
      const text = question.trim();
      if (!text || busy) return;
      latest.current += 1;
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
              patchLast((l) => ({ ...l, pending: false, text: e.answer.text, answer: e.answer }));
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
          setTimeout(() => setMood('idle'), 1500);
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
      } else {
        try {
          const res = await fetch(`/api/nova/chats/${encodeURIComponent(id)}${hide ? '' : '/restore'}`, {
            method: hide ? 'DELETE' : 'POST',
          });
          if (!res.ok) return false;
        } catch {
          return false;
        }
      }
      if (hide && current.current === id) newChat();
      await loadChats();
      return true;
    },
    [mode, loadChats, newChat],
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
      open,
      newChat,
      remove: (id) => flip(id, true),
      restore: (id) => flip(id, false),
    }),
    [mode, conversationId, lines, status, busy, chats, chatsLoaded, ask, open, newChat, flip],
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
