'use client';
/**
 * Memory (S2.2.5), from Nova's page: the decisions Nova remembers, each with the reason, Nova's prediction
 * and what happened, where it came from, and "That's wrong" / "Forget this" (S2.6.17); then Nova's track
 * record from the back-test (S2.6.18), StratiqAI's own edge. Mock memories until S12. Since S10 chunk F the
 * decisions history (S10.4.1) sits at the top (Arnav, 2 Dec 2026: "On the Memory page, at the top").
 */
import { useState } from 'react';
import { MemoryCard, PageHeader, TrackRecordPanel, useNova, usePageBriefing } from '@stratiq/ui/nova';
import { NotReadyYet } from '@/components/nova/not-ready';
import { DecisionsHistory } from './decisions-history';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

/** A run without memories or a track record (a real company's, until S12 and S8.8) gets "not ready yet". */
export function Memory() {
  const run = useRun();
  if (!hasRunFacts(run))
    return (
      <div>
        <PageHeader
          title="What Nova remembers"
          sub="Every decision with its reason, Nova’s prediction, and what actually happened. Correct anything that’s wrong."
        />
        <div className="space-y-md">
          <DecisionsHistory practice={Boolean(run.meta.is_mock)} />
          <NotReadyYet title="Nova's memories" as="h2">
            Your goals, preferences and patterns, kept with each decision, arrive once Nova starts
            remembering.
          </NotReadyYet>
          <NotReadyYet title="Nova's track record" as="h2">
            How often Nova&apos;s runway calls were right arrives once your numbers carry the back-test.
          </NotReadyYet>
        </div>
      </div>
    );
  return <Remembered />;
}

function Remembered() {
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
      <div className="mb-xl">
        <DecisionsHistory practice={Boolean(run.meta.is_mock)} />
      </div>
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
