'use client';
/**
 * Alerts (S2.2.5), from Nova's page, laid out as Action required (S2.6.16): the header "4 need you, 1,280
 * fine", then each item with its priority, amount, why it matters, a suggested next step and one
 * read-only action; good news gets its own variant. Items are mock facts until S13.
 */
import { useState } from 'react';
import type { ActionFact } from '@stratiq/mock-run';
import {
  ActionCard,
  ExceptionHeader,
  NothingNeedsYou,
  PageHeader,
  useNova,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';

/**
 * A run without action items (a real company's, until S13 builds the nightly checks) gets "not ready yet",
 * never "nothing needs you": nothing has been checked yet.
 */
export function Alerts() {
  const run = useRun();
  if (!hasRunFacts(run))
    return (
      <div>
        <PageHeader
          title="What needs you"
          sub="Nova checks your books every night and lists only what matters. Every action here only reads; nothing changes your books."
        />
        {/* Review fix 17 (6 Dec 2026): "Coming soon" on Alerts. */}
        <NotReadyYet title="Tonight's checks" as="h2" label="Coming soon">
          The nightly checks on your books are coming soon. Until they run, this page stays empty rather than
          saying all is well.
        </NotReadyYet>
      </div>
    );
  return <ActionList />;
}

function ActionList() {
  const run = useRun();
  const { toast } = useNova();
  const [done, setDone] = useState<string[]>([]);
  const problems = run.facts.actions.filter((a) => a.kind === 'problem');
  const good = run.facts.actions.filter((a) => a.kind === 'good_news');
  const open = problems.filter((a) => !done.includes(a.id));

  const act = (item: ActionFact) => {
    if (item.action === 'ask_nova')
      window.dispatchEvent(new CustomEvent('nova:ask', { detail: item.question ?? item.title }));
    else if (item.action === 'send_to_accountant')
      toast('Sent to your accountant with the details. (Practice: nothing left the app.)', 'arc');
    else {
      setDone((d) => [...d, item.id]);
      toast('Marked reviewed.', 'gain');
    }
  };

  usePageBriefing('alerts', [
    {
      anchor: 'alerts-list',
      mood: 'alert',
      text: `${open.length} things need you today. The most important: ${(problems[0]?.title ?? 'nothing urgent').replace(/^./, (c) => c.toLowerCase())}. Each card has one next step, and nothing here changes your books.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        title="What needs you"
        sub="Nova checks your books every night and lists only what matters. Every action here only reads; nothing changes your books."
        right={<ExceptionHeader needYou={open.length} fine={run.facts.trust.fine} />}
      />
      {open.length === 0 ? (
        <NothingNeedsYou />
      ) : (
        <div data-nova="alerts-list" className="panels">
          {problems.map((a) => (
            <ActionCard key={a.id} item={a} onAction={act} done={done.includes(a.id)} />
          ))}
        </div>
      )}
      {good.length > 0 && (
        <section className="mt-xl">
          <h2 className="mb-md text-2xl">Good news</h2>
          <div className="panels">
            {good.map((a) => (
              <ActionCard key={a.id} item={a} onAction={act} done={done.includes(a.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
