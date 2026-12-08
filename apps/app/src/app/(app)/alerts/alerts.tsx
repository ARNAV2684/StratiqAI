'use client';
/**
 * Alerts (S2.2.5), laid out as Action required (S2.6.16): what needs the founder, most urgent first, good news
 * apart, and the checks behind it all.
 *
 * The redesign, step 7 (8 Dec 2026): a real company sees what the checks on its books found (S13); it said
 * "Coming soon". The list itself is `alertEntries`, the same one Command Center and the menu's count read.
 */
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { ActionFact } from '@stratiq/mock-run';
import { Figures, PageHeader, StatusChip, count, useNova, usePageBriefing } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { Smoke } from '@/components/look/smoke';
import { CheckList, PassedChip, passedOf } from '@/components/nova/check-list';
import { rowsPath, useDrillOpen } from '@/components/nova/drill/drill';
import { useAppHref, useRun } from '@/components/nova/run-context';
import { useViewHref } from '@/components/nova/shell/view-href';
import { alertEntries, needsYou, type AlertEntry } from '@/lib/alerts/alerts';
import { bookChecks } from '@/lib/run/book-checks';
import { hasRunFacts } from '@/lib/run/company-run';
import { lastCompleteMonth } from '@/lib/shell/date-range';

const PRACTICE_BUTTON = {
  ask_nova: 'Ask Nova',
  send_to_accountant: 'Send to my accountant',
  mark_reviewed: 'Mark reviewed',
} as const;

/** What a button is about, for a screen reader. */
const About = ({ title }: { title: string }) => (
  <span className="sr-only">
    : <Figures text={title} />
  </span>
);

/** Where to look: a page, or the rows behind the number. */
function Look({ entry }: { entry: AlertEntry }) {
  const open = useDrillOpen();
  const href = useViewHref();
  const appHref = useAppHref();
  const { look, title } = entry;
  if (!look) return null;
  if (look.kind === 'page')
    return (
      <Link href={href(look.to)} className="btn btn-sm">
        {look.label}
        <About title={title} />
      </Link>
    );
  const key = { metric: look.metric, period: look.period, scenario: look.scenario };
  const words = (
    <>
      See the records
      <About title={title} />
    </>
  );
  return open ? (
    <button type="button" className="btn btn-sm" onClick={() => open({ key, label: title })}>
      {words}
    </button>
  ) : (
    <Link href={appHref(rowsPath(key, title))} className="btn btn-sm">
      {words}
    </Link>
  );
}

export function Alerts() {
  const run = useRun();
  const { toast } = useNova();
  const [done, setDone] = useState<string[]>([]);
  const practice = hasRunFacts(run);
  const entries = alertEntries(run);
  const need = needsYou(entries ?? []);
  const open = need.filter((e) => !done.includes(e.id));
  const act = need.filter((e) => e.level === 'act');
  const later = need.filter((e) => e.level === 'look');
  const notes = (entries ?? []).filter((e) => e.level === 'note');
  const good = (entries ?? []).filter((e) => e.level === 'good');
  const asOf = run.company.data_as_of;
  const checks = asOf ? bookChecks(run, lastCompleteMonth(asOf)) : [];
  const allPassed = passedOf(checks) === checks.length;

  // The practice company's buttons are pretend: nothing leaves the app.
  const press = (item: ActionFact) => {
    if (item.action === 'ask_nova')
      window.dispatchEvent(new CustomEvent('nova:ask', { detail: item.question ?? item.title }));
    else if (item.action === 'send_to_accountant')
      toast('Sent to your accountant with the details. (Practice: nothing left the app.)', 'arc');
    else {
      setDone((d) => [...d, item.id]);
      toast('Marked reviewed.', 'gain');
    }
  };

  usePageBriefing(
    'alerts',
    entries === null
      ? []
      : [
          {
            anchor: 'alerts-list',
            mood: open.length > 0 ? 'alert' : undefined,
            text: !open[0]
              ? 'Nothing needs you today.'
              : `${open.length === 1 ? '1 thing needs' : `${open.length} things need`} you today. The most important: ${practice ? open[0].title.replace(/^./, (c) => c.toLowerCase()) : open[0].title}. ${practice ? 'Each card has one next step, and nothing' : 'Each one says what to do next, and nothing'} here changes your books.`,
          },
        ],
  );

  const buttons = (e: AlertEntry) =>
    e.practice ? (
      <button
        type="button"
        className={clsx('btn btn-sm', e.practice.action === 'ask_nova' && 'btn-primary')}
        onClick={() => press(e.practice!)}
        disabled={done.includes(e.id)}
      >
        {PRACTICE_BUTTON[e.practice.action]}
        <About title={e.title} />
      </button>
    ) : (
      <Look entry={e} />
    );
  const reviewed = (e: AlertEntry) => done.includes(e.id) && <StatusChip>Reviewed</StatusChip>;
  const list = (title: string, items: AlertEntry[]): ReactNode =>
    items.length > 0 && (
      <section className="panel card">
        <h2>{title}</h2>
        <ul className="looks-at">
          {items.map((e) => (
            <li key={e.id} className={clsx(done.includes(e.id) && 'opacity-60')}>
              <h3>
                <Figures text={e.title} />
              </h3>
              {e.figure && <b className="num">{e.figure}</b>}
              <Words entry={e} />
              <div className="acts">
                {reviewed(e)}
                {buttons(e)}
              </div>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="stack">
      <PageHeader
        title="What needs you"
        sub="Nova checks your books every night and lists only what matters. Every action here only reads; nothing changes your books."
      />
      <div className="row alerts" style={{ ['--c' as string]: 'minmax(0, 1.65fr) minmax(0, 1fr)' }}>
        <div className="stack" data-nova="alerts-list">
          {entries === null && (
            <p role="status" className="note bad">
              The list of what needs you couldn’t be read just now. Reload the page to try again.
            </p>
          )}
          {entries !== null && open.length === 0 && need.length === 0 && (
            <section className="panel deep plasma card calm" style={{ ['--smoke' as string]: 0.6 }}>
              <Smoke />
              <h2>{allPassed ? 'Nothing needs you.' : 'Nothing new needs you.'}</h2>
              <p>
                {allPassed
                  ? 'Nova looks again tonight.'
                  : 'The checks that still need a look are listed on this page.'}
              </p>
            </section>
          )}
          {act.map((e, i) => (
            <article
              key={e.id}
              className={clsx('panel deep plasma card act-now', done.includes(e.id) && 'opacity-60')}
              style={{ ['--smoke' as string]: i === 0 ? 0.5 : 0.32 }}
            >
              <Smoke />
              <div className="flex flex-wrap items-center gap-xs">
                <StatusChip tone="risk">Act now</StatusChip>
                {reviewed(e)}
              </div>
              {e.figure && <p className="num amt">{e.figure}</p>}
              <h2>
                <Figures text={e.title} />
              </h2>
              <Words entry={e} />
              <div className="acts">{buttons(e)}</div>
            </article>
          ))}
          {list('Take a look when you can', later)}
          {list('Good to know', notes)}
        </div>

        <div className="stack">
          {entries !== null && (
            <section className="panel card meter">
              <p className="num n">{open.length}</p>
              <h2>{open.length === 1 ? 'thing needs you' : 'things need you'}</h2>
              <div className="dots" aria-hidden="true">
                {open.map((e) => (
                  <i key={e.id} className={e.level === 'act' ? 'on' : undefined} />
                ))}
              </div>
              {practice && (
                <p className="sub">
                  <span className="num">{count(run.facts.trust.fine)}</span> fine
                </p>
              )}
            </section>
          )}
          {good.length > 0 && (
            <section className="stack" aria-labelledby="good-news">
              <div className="sec">
                <h2 id="good-news">Good news</h2>
              </div>
              {good.map((e) => (
                <article key={e.id} className={clsx('good', done.includes(e.id) && 'opacity-60')}>
                  {e.figure && <p className="num">{e.figure}</p>}
                  <h3>
                    <Figures text={e.title} />
                  </h3>
                  <Words entry={e} />
                  <div className="acts">
                    {reviewed(e)}
                    {buttons(e)}
                  </div>
                </article>
              ))}
            </section>
          )}
          {checks.length > 0 && (
            <section className="panel thin card" data-nova="checks">
              <div className="card-h">
                <h2>What Nova checked</h2>
                <PassedChip checks={checks} />
              </div>
              <div className="mt-xs">
                <CheckList checks={checks} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** What happened and what to do next; an entry of several places keeps them one click away. */
function Words({ entry: e }: { entry: AlertEntry }) {
  return (
    <div className="words">
      {e.text && (
        <p>
          <Figures text={e.text} />
        </p>
      )}
      {e.next && (
        <p className="next">
          <strong>Next step:</strong> <Figures text={e.next} />
        </p>
      )}
      {e.places.length > 0 && (
        <details className="gloss">
          <summary>
            See the <Figures text={e.figure ?? ''} />
          </summary>
          <ul className="limits mt-xs">
            {e.places.map((p) => (
              <li key={p.id}>
                <Figures text={p.text} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
