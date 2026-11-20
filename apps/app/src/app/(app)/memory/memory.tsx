'use client';
/**
 * Memory (S2.2.5), from Nova's page: the decisions Nova remembers, each with the reason, Nova's prediction
 * and what happened, where it came from, and "That's wrong" / "Forget this" (S2.6.17); then Nova's track
 * record from the back-test (S2.6.18), StratiqAI's own edge. Mock memories until S12.
 */
import { useState } from 'react';
import { MemoryCard, PageHeader, TrackRecordPanel, useNova, usePageBriefing } from '@stratiq/ui/nova';
import { useRun } from '@/components/nova/run-context';

export function Memory() {
  const run = useRun();
  const { toast } = useNova();
  const [hidden, setHidden] = useState<string[]>([]);
  const memories = run.facts.memories.filter((m) => !hidden.includes(m.id));
  const tr = run.facts.track_record;

  usePageBriefing('memory', [
    {
      anchor: 'memories',
      text: 'This is what I remember about our decisions: why we made them, what I predicted, and what actually happened.',
    },
    {
      anchor: 'memories',
      text: 'I also keep the context a good CFO would: your goals, your preferences, and patterns, like which customers pay late. You never have to re-explain.',
    },
    {
      anchor: 'track-record',
      text: `And here's how often I was right. My runway calls landed within a month ${tr.hits} times out of ${tr.calls}.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        title="What Nova remembers"
        sub="Every decision with its reason, Nova’s prediction, and what actually happened. Correct anything that’s wrong."
      />
      <div data-nova="memories" className="panels">
        {memories.map((m) => (
          <MemoryCard
            key={m.id}
            memory={m}
            onWrong={() =>
              toast('Thanks. Correcting memories arrives with S12; nothing was changed.', 'warn')
            }
            onForget={() => {
              setHidden((h) => [...h, m.id]);
              toast('Hidden for this visit. Forgetting for good arrives with S12.', 'arc');
            }}
          />
        ))}
      </div>
      <div className="mt-xl">
        <TrackRecordPanel record={tr} />
      </div>
    </div>
  );
}
