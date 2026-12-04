'use client';
/**
 * S12.2.2 · "Want me to remember that?" in the chat. After an answer, Nova's background helper (S12.2.1,
 * `memory-capture`) may suggest a memory from the founder's own sentence. Once it's ready it shows under the
 * chat with Keep / Edit / No (Arnav, 4 Dec 2026: "In the chat and on the page"); one left unanswered also
 * waits on the Memory page. Nothing is used until it's kept.
 *
 * The helper runs after the answer, so the chat looks a few times in the first half minute after each
 * answer, and once when a chat opens. Only this person's suggestions from this chat show (the table's policy
 * shows a suggestion only to the person whose chat it came from). Member chats only: the practice tour saves
 * nothing.
 */
import { useEffect, useState } from 'react';
import { useNova } from '@stratiq/ui/nova';
import { loadMemories } from '@/lib/memory/client';
import type { MemoryView } from '@/lib/memory/view';
import { MemoryNoteCard } from './memory-card';

/** When to look again after an answer, in milliseconds: the helper usually finishes in a few seconds. */
export const LOOK_AFTER_MS = [0, 3000, 8000, 15000, 30000] as const;

export const ASK = 'Want me to remember that?';

export function ChatSuggestions({
  conversationId,
  answered,
}: {
  conversationId: string | null;
  /** How many answers the chat holds: a new one starts another few looks. */
  answered: number;
}) {
  const { toast } = useNova();
  const [found, setFound] = useState<MemoryView[]>([]);
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    if (!conversationId) return;
    let live = true;
    const look = async () => {
      const r = await loadMemories({ show: 'suggestions' });
      if (!live || !r.ok) return;
      setCanEdit(r.canEdit);
      setFound(r.memories.filter((m) => m.conversationId === conversationId));
    };
    const timers = LOOK_AFTER_MS.map((ms) => setTimeout(() => void look(), ms));
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
  }, [conversationId, answered]);

  const shown = found.filter((m) => m.conversationId === conversationId);
  if (shown.length === 0 || !canEdit) return null;

  return (
    <section className="panel" aria-label={ASK} data-slot="memory-suggestions">
      <h3 className="px-lg pt-md text-md">{ASK}</h3>
      <ul className="divide-y divide-rule">
        {shown.map((m) => (
          <li key={m.id}>
            <MemoryNoteCard
              v={m}
              canEdit={canEdit}
              suggestion
              heading="h4"
              onChanged={(_, what) => {
                setFound((f) => f.filter((x) => x.id !== m.id));
                toast(
                  what === 'turned_down'
                    ? 'OK. Nova won’t keep that.'
                    : 'Kept. You’ll find it on the Memory page.',
                  'arc',
                );
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
