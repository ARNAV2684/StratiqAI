'use client';
/**
 * S12.2.2 · "Want me to remember that?" in the chat. After an answer, Nova's background helper (S12.2.1,
 * `memory-capture`) may suggest a memory from the founder's own sentence. Once it's ready it shows under the
 * chat with Keep / Edit / No (Arnav, 4 Dec 2026: "In the chat and on the page"); one left unanswered also
 * waits on the Memory page. Nothing is used until it's kept.
 *
 * The chat looks once when an answer arrives (and when a chat opens) and, because the helper runs after the
 * answer, once more a few seconds later; never more (coordinator, 4 Dec 2026). While memory is paused it looks
 * no further and shows nothing. Only this person's suggestions from this chat show (the table's policy shows a
 * suggestion only to the person whose chat it came from). A failed look shows nothing: never an error over the
 * chat. Member chats only: the practice tour saves nothing.
 */
import { useEffect, useState } from 'react';
import { useNova } from '@stratiq/ui/nova';
import { loadMemories } from '@/lib/memory/client';
import type { MemoryView } from '@/lib/memory/view';
import { MemoryNoteCard } from './memory-card';

/** When to look after an answer, in milliseconds: at once, then one re-check (the helper takes a few seconds). */
export const LOOK_AFTER_MS = [0, 5000] as const;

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
    const timers: ReturnType<typeof setTimeout>[] = [];
    const look = async () => {
      const r = await loadMemories({ show: 'suggestions' });
      if (!live || !r.ok) return;
      if (r.paused) {
        // S12.4.2: nothing while memory is paused, and no re-check.
        timers.forEach(clearTimeout);
        setFound([]);
        return;
      }
      setCanEdit(r.canEdit);
      setFound(r.memories.filter((m) => m.conversationId === conversationId));
    };
    for (const ms of LOOK_AFTER_MS) timers.push(setTimeout(() => void look(), ms));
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
