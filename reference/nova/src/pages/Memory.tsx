// Memory: the persistent half of the foundational layer. An audit trail on one spine:
// each decision with when it was made (cool), who made it (accent), what Nova predicted and what really happened.
import { CheckCircle2, Clock3 } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { PageHeader, StatusChip } from '@/components/ui';
import { useApp } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const FACTS = [
  ['Goal', 'Raise a Series A in Q3 2027'],
  ['Preference', 'No layoffs; cut tools and events first'],
  ['Pattern', 'Harbor Logistics pays ~30 days late every year'],
  ['Pattern', 'Payroll runs on the 1st and the 15th'],
  ['Context', 'Fieldstone Ventures led the $2M seed (Dec 2025)'],
  ['Team', `${BRAND.accountant} (${BRAND.accountantFirm}) closes the books by the 3rd`],
];

const ACC = { 'spot-on': { tone: 'gain' as const, label: 'Spot on' }, close: { tone: 'arc' as const, label: 'Close' }, off: { tone: 'warn' as const, label: 'Off' } };

export default function Memory() {
  const memory = useApp((s) => s.memory);
  const scored = memory.filter((m) => m.accuracy);
  const hits = scored.filter((m) => m.accuracy !== 'off').length;

  usePageBriefing('memory', [
    {
      anchor: 'memory-timeline',
      title: 'Memory',
      text: `I remember every decision we make, what I predicted, and what actually happened. So far ${hits} of my ${scored.length} predictions were on target. That's how you know when to trust me.`,
    },
    {
      anchor: 'memory-facts',
      title: 'What I know about us',
      text: `I also keep the context a good CFO would: your goals, your preferences, and patterns, like which customers pay late. You never have to re-explain.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Memory"
        title="Decisions, predictions, and what really happened"
        sub={`A chatbot forgets. ${BRAND.assistant} remembers every decision, checks its own predictions against your real numbers, and gets better at advising you.`}
      />
      <div className="grid items-start gap-2xl xl:grid-cols-[minmax(0,1fr)_340px]">
        <ol data-nova="memory-timeline" className="border-l border-rule-2">
          {memory.map((m) => (
            <li key={m.id} className="relative pb-xl pl-xl last:pb-0">
              <span aria-hidden="true" className={clsx('absolute -left-[5px] top-[6px] h-[9px] w-[9px] rounded-full border', m.actual ? 'border-ok bg-ok' : 'border-rule-2 bg-paper')} />
              <div className="flex flex-wrap items-center gap-x-sm gap-y-2xs text-sm">
                <time className="num text-cool">{m.date}</time>
                <span className="text-accent">{m.source === 'seed' ? 'Decision' : m.source === 'lab' ? 'From the Decision Lab' : `Asked ${BRAND.assistant}`}</span>
                <span className="ml-auto">{m.accuracy ? <StatusChip tone={ACC[m.accuracy].tone}>{ACC[m.accuracy].label}</StatusChip> : <StatusChip tone="arc">Tracking</StatusChip>}</span>
              </div>
              <h2 className="mt-xs max-w-[40ch] text-xl leading-snug">{m.title}</h2>
              <p className="mt-2xs text-md text-ink-2">Why: {m.why}</p>
              <div className="panels mt-md md:grid-cols-2">
                <div className="p-md">
                  <h3 className="text-sm font-medium text-muted">{BRAND.assistant} predicted</h3>
                  <p className="mt-3xs text-sm text-ink">{m.predicted}</p>
                </div>
                <div className={clsx('p-md', m.actual && '!bg-ok-soft')}>
                  <h3 className="flex items-center gap-2xs text-sm font-medium text-muted">
                    {m.actual ? <CheckCircle2 size={14} aria-hidden="true" className="text-ok" /> : <Clock3 size={14} aria-hidden="true" />} What happened
                  </h3>
                  <p className="mt-3xs text-sm text-ink">{m.actual ?? 'Checking against your books every month; first result in 30 days.'}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <aside className="space-y-xl xl:sticky xl:top-[96px]">
          <section className="panel p-lg">
            <h2 className="label">Prediction track record</h2>
            <div className="mt-xs flex items-baseline gap-xs">
              <span className="reading text-reading-s">
                {hits}/{scored.length}
              </span>
              <span className="text-md text-ink-2">on target</span>
            </div>
            <p className="mt-sm text-sm text-ink-2">Every prediction is scored against what actually landed in your books. Misses are kept too; that’s how the model improves.</p>
          </section>
          <section data-nova="memory-facts" className="panel p-lg">
            <h2 className="text-lg">What I know about {BRAND.company}</h2>
            <dl className="mt-sm">
              {FACTS.map(([k, v]) => (
                <div key={v} className="grid grid-cols-[88px_minmax(0,1fr)] gap-sm border-t border-rule py-xs text-sm">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
