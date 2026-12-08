'use client';
/**
 * S12.4.3 · Memory chips under an answer: "using: hiring plan · 12 Nov", one per memory Nova was given
 * (`Answer.recalled`, ids and freshness only, chunk C). Each chip opens that memory in a small pop-over over
 * the chat (Arnav, 4 Dec 2026: "Small pop-over in the chat"), with Edit / Forget and a link to the Memory page.
 *
 * The chips read the memories' words by id when the answer shows, as the signed-in person; a memory forgotten
 * since has no words and gets no chip. The practice tour's answers carry no memories.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Figures, Modal, useNova } from '@stratiq/ui/nova';
import { loadMemories } from '@/lib/memory/client';
import { chipName, type MemoryView } from '@/lib/memory/view';
import { useAppHref } from '../run-context';
import { MemoryNoteCard } from './memory-card';

const short = (on: string) =>
  new Date(`${on}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

export function MemoryChips({ ids }: { ids: readonly string[] }) {
  const { toast } = useNova();
  const appHref = useAppHref();
  const [memories, setMemories] = useState<MemoryView[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const key = ids.join(',');

  useEffect(() => {
    if (!key) return;
    let live = true;
    void loadMemories({ ids: key.split(',') }).then((r) => {
      if (!live || !r.ok) return;
      const order = key.split(',');
      setMemories([...r.memories].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)));
      setCanEdit(r.canEdit);
    });
    return () => {
      live = false;
    };
  }, [key]);

  if (memories.length === 0) return null;
  const opened = memories.find((m) => m.id === open) ?? null;

  return (
    <div className="flex flex-wrap items-center gap-xs" data-slot="memory-chips">
      <span className="text-xs text-muted">Using what you told me:</span>
      {memories.map((m) => (
        <button
          key={m.id}
          type="button"
          className="chip chip-person min-h-[28px] text-xs"
          onClick={() => setOpen(m.id)}
          aria-label={`Open the memory: ${chipName(m)}, ${short(m.on)}`}
        >
          <Figures text={`${chipName(m)} · ${short(m.on)}`} />
        </button>
      ))}
      {/* On the page itself, not in Ask Nova's dark room, whose own layer would hold it under the menu. */}
      {createPortal(
        <Modal open={opened !== null} onClose={() => setOpen(null)} title="What Nova remembered">
          {opened && (
            <>
              <div className="-mx-lg">
                <MemoryNoteCard
                  v={opened}
                  canEdit={canEdit}
                  heading="h3"
                  onChanged={(now, what) => {
                    setMemories((ms) =>
                      now
                        ? ms.map((x) => (x.id === opened.id ? now : x))
                        : ms.filter((x) => x.id !== opened.id),
                    );
                    if (!now) setOpen(null);
                    toast(
                      what === 'forgotten'
                        ? 'Forgotten for good. Nova won’t use it again.'
                        : 'Saved. Nova uses the new words from your next question.',
                      'arc',
                    );
                  }}
                />
              </div>
              <Link href={appHref('/memory')} className="link text-sm" onClick={() => setOpen(null)}>
                Open on the Memory page
              </Link>
            </>
          )}
        </Modal>,
        document.body,
      )}
    </div>
  );
}
