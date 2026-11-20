// Alerts: Nova's to-do list for the founder, with hand-offs to the human finance team.
// Each urgency is one surface of rows; the team panel sits beside them.
import { Link } from 'react-router-dom';
import { Check, Send, UserRound } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { ALERTS, type Urgency } from '@/data/alerts';
import { PageHeader, StatusChip } from '@/components/ui';
import { useApp } from '@/state/app';
import { usePageBriefing } from '@/nova/usePageBriefing';

const GROUPS: { id: Urgency; label: string; tone: 'risk' | 'warn' | 'mute' }[] = [
  { id: 'now', label: 'Act now', tone: 'risk' },
  { id: 'week', label: 'This week', tone: 'warn' },
  { id: 'fyi', label: 'Good to know', tone: 'mute' },
];

export default function Alerts() {
  const { doneAlerts, markAlert, toast } = useApp();
  const open = ALERTS.filter((a) => !doneAlerts.includes(a.id));
  const first = open.find((a) => a.urgency === 'now');

  usePageBriefing('alerts', [
    {
      anchor: first ? `alert-${first.id}` : 'alerts-head',
      title: 'Your to-do list',
      text: `I go through every transaction, invoice and bill each night. Today there are ${open.filter((a) => a.urgency === 'now').length} things worth acting on. I've sorted them by urgency and suggested what to do.`,
    },
    {
      anchor: 'alerts-team',
      title: 'Working with your team',
      text: `Anything that needs a human accountant goes straight to ${BRAND.accountant} with my notes attached. I don't replace your finance team; I give them a head start.`,
    },
  ]);

  return (
    <div>
      <PageHeader
        nova="alerts-head"
        eyebrow="Alerts"
        title="What needs your attention"
        sub={`${BRAND.assistant} reviews every transaction, invoice and bill overnight, then tells you what matters, and what to do about it.`}
      />
      <div className="grid items-start gap-2xl xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-2xl">
          {GROUPS.map((g) => {
            const items = ALERTS.filter((a) => a.urgency === g.id);
            const openCount = items.filter((a) => !doneAlerts.includes(a.id)).length;
            return (
              <section key={g.id}>
                <div className="mb-sm flex items-center gap-sm">
                  <h2 className="text-2xl">{g.label}</h2>
                  <StatusChip tone={g.tone}>{openCount} open</StatusChip>
                </div>
                <div className="panels">
                  {items.map((a) => {
                    const done = doneAlerts.includes(a.id);
                    return (
                      <article key={a.id} data-nova={`alert-${a.id}`} className={clsx('p-lg transition-opacity duration-short', done && 'opacity-55')}>
                        <div className="flex flex-wrap items-start justify-between gap-sm">
                          <h3 className={clsx('max-w-[48ch] text-xl leading-snug', done && 'line-through')}>{a.title}</h3>
                          <span className="text-xs text-muted">{a.source}</span>
                        </div>
                        <p className="mt-2xs text-md text-ink-2">{a.what}</p>
                        <dl className="mt-md grid gap-md md:grid-cols-2">
                          <div>
                            <dt className="text-sm font-medium text-ink">Why it matters</dt>
                            <dd className="mt-3xs text-sm text-ink-2">{a.why}</dd>
                          </div>
                          <div className="rounded-card border border-rule-2 p-sm">
                            <dt className="text-sm font-medium text-accent">{BRAND.assistant} suggests</dt>
                            <dd className="mt-3xs text-sm text-ink">{a.suggestion}</dd>
                          </div>
                        </dl>
                        {!done && (
                          <div className="mt-md flex flex-wrap gap-xs">
                            {a.ask && (
                              <button type="button" className="btn btn-sm" onClick={() => window.dispatchEvent(new CustomEvent('nova:ask', { detail: a.ask }))}>
                                Handle with {BRAND.assistant}
                              </button>
                            )}
                            {a.to && (
                              <Link to={a.to} className="btn btn-sm">
                                Open details
                              </Link>
                            )}
                            {a.accountant && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => {
                                  markAlert(a.id);
                                  toast(`Sent to ${BRAND.accountant} with my notes. I'll follow up if it's not resolved by Friday.`);
                                }}
                              >
                                <Send size={14} aria-hidden="true" /> Send to {BRAND.accountant.split(' ')[0]}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm btn-quiet"
                              onClick={() => {
                                markAlert(a.id);
                                toast('Marked as done.', 'gain');
                              }}
                            >
                              <Check size={14} aria-hidden="true" /> Mark done
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="space-y-xl xl:sticky xl:top-[96px]">
          <section data-nova="alerts-team" className="panel p-lg">
            <h2 className="text-lg">Your finance team</h2>
            <div className="mt-md flex items-center gap-sm">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-3">
                <UserRound size={18} aria-hidden="true" className="text-ink-2" />
              </div>
              <div>
                <div className="text-md font-medium text-ink">{BRAND.accountant}</div>
                <div className="text-sm text-muted">Accountant at {BRAND.accountantFirm}</div>
              </div>
            </div>
            <p className="mt-sm text-sm text-ink-2">
              {BRAND.assistant} doesn’t replace your accountant; it hands them a head start. Anything that needs a human signature goes to {BRAND.accountant.split(' ')[0]} with context attached.
            </p>
            <dl className="mt-md text-sm">
              {[
                ['Month-end close', 'Done for Oct'],
                ['Categorisation review', '7 waiting'],
                ['Last sign-off', '3 Nov'],
              ].map(([a, b]) => (
                <div key={a} className="flex justify-between gap-sm border-t border-rule py-xs">
                  <dt className="text-ink-2">{a}</dt>
                  <dd className="tabular text-ink">{b}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="px-lg">
            <h2 className="text-md">How I flag things</h2>
            <dl className="mt-xs space-y-xs text-sm text-ink-2">
              <div>
                <dt className="inline">
                  <StatusChip tone="risk">Act now</StatusChip>
                </dt>{' '}
                <dd className="inline">money at risk, or a deadline this week.</dd>
              </div>
              <div>
                <dt className="inline">
                  <StatusChip tone="warn">This week</StatusChip>
                </dt>{' '}
                <dd className="inline">worth a decision soon.</dd>
              </div>
              <div>
                <dt className="inline">
                  <StatusChip tone="mute">Good to know</StatusChip>
                </dt>{' '}
                <dd className="inline">no action, just context.</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
