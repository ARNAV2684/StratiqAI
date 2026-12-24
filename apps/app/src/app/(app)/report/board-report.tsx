'use client';
/**
 * Board Report (S2.2.5, S2.8.3), from Nova's: a monthly investor update drafted from the latest run, set on
 * paper in both modes so it prints cleanly. Plan vs actual ("We said $165K; we spent $178K") needs a saved
 * plan, so it is shown as arriving later, with the share link and data room (after V1).
 *
 * The redesign, step 7 (8 Dec 2026): a real company gets its update too (it said "Coming soon"), and every
 * paragraph can be changed on the page. The words come from `boardUpdate`; changes live on the page only.
 */
import { memo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrivesLater,
  Figures,
  PageHeader,
  StatusChip,
  dayLong,
  monthLong,
  useNova,
  usePageBriefing,
} from '@stratiq/ui/nova';
import { Copy, Printer } from '@stratiq/ui/nova/kit';
import { useSearchParams } from 'next/navigation';
import { CashAhead, MrrBars } from '@/components/charts/report-charts';
import { Smoke } from '@/components/look/smoke';
import { NotReadyYet } from '@/components/nova/not-ready';
import { useRun } from '@/components/nova/run-context';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { useViewHref } from '@/components/nova/shell/view-href';
import { boardUpdate, emailText, type BoardUpdate } from '@/lib/report/update';
import { parseView, rangeMonths } from '@/lib/shell/date-range';

const ASK =
  'Add your ask here. Investors answer specific ones best: an introduction, a hire, a view on timing.';

/**
 * A paragraph the founder can change in place. Drawn once for its words and never again, so React leaves what
 * the founder typed alone.
 */
const Says = memo(function Says({ text, label, hint }: { text: string; label: string; hint: string }) {
  return (
    <p
      className="says"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-hint={hint}
      // Emptied again, it shows its hint (a browser leaves a line break behind).
      onInput={(e) => {
        if (!e.currentTarget.textContent?.trim()) e.currentTarget.textContent = '';
      }}
      spellCheck
    >
      {text ? <Figures text={text} /> : null}
    </p>
  );
});

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section data-part={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function BoardReport() {
  const run = useRun();
  const [digits] = useRateDigits();
  // S9 piece F: the update is for the range's last whole month (Arnav, 1 Dec 2026: "Follow the date range").
  const month = rangeMonths(parseView(useSearchParams()).range, run.company.data_as_of).to;
  const update = run.company.data_as_of ? boardUpdate(run, month, digits) : null;
  if (!update)
    return (
      <div>
        <PageHeader
          title="Investor update"
          sub="Nova drafts a monthly update from your saved numbers, ready to print or copy into an email."
        />
        <NotReadyYet title="Your first update" as="h2">
          It arrives with your first whole month of numbers.
        </NotReadyYet>
      </div>
    );
  // A new run or month is a new draft.
  return <Draft key={`${run.meta.run_id}:${month}`} update={update} month={month} />;
}

function Draft({ update, month }: { update: BoardUpdate; month: string }) {
  const run = useRun();
  const { toast } = useNova();
  const href = useViewHref();
  const doc = useRef<HTMLElement>(null);
  const [ready, setReady] = useState<string[]>([]);
  const name = monthLong(month);
  const asOf = dayLong(run.company.data_as_of);

  usePageBriefing('report', [
    { anchor: 'report-doc', text: `Your ${name} investor update is drafted and ready to review.` },
    {
      anchor: 'report-doc',
      text: 'Every number in it comes straight from your books. Read it through, then print it or copy it into an email.',
    },
  ]);

  const copy = async () => {
    // What's on the page now, the founder's own changes included.
    const parts = [...(doc.current?.querySelectorAll<HTMLElement>('[data-part]') ?? [])].map((part) => ({
      title: part.dataset.part ?? '',
      lines: [...part.querySelectorAll<HTMLElement>('.says, [data-line]')].map(
        (el) => el.dataset.line ?? el.innerText,
      ),
    }));
    try {
      await navigator.clipboard.writeText(
        emailText(`${run.company.name}, ${name} update`, update.headline, parts),
      );
      toast('Copied as an email. Paste it into your mail app.', 'gain');
    } catch {
      toast('Your browser blocked the clipboard. Select the update and copy it instead.', 'warn');
    }
  };

  const todo: [string, ReactNode][] = [
    ['ask', 'Add your own ask under “Where you can help”'],
    ...(update.gap
      ? [
          [
            'gap',
            <>
              Be ready for the <span className="num">{update.gap}</span> gap between revenue and MRR
            </>,
          ] as [string, ReactNode],
        ]
      : []),
    ['read', 'Read it once, out loud'],
  ];

  return (
    <div className="stack">
      <div className="no-print">
        <PageHeader
          title={`${name} investor update`}
          sub="Drafted by Nova from the latest saved run. Click any paragraph to change it."
        />
      </div>
      <div className="row desk" style={{ ['--c' as string]: 'minmax(0, 1fr) 270px' }}>
        <article ref={doc} data-nova="report-doc" className="sheet">
          <div className="sheet-cover plasma">
            <Smoke />
            <h2>
              <Figures text={update.headline} />
            </h2>
            <p>
              {run.company.name}, data as of {asOf}
            </p>
          </div>
          <Part title="The short version">
            <Says text={update.short} label="The short version" hint="Say how the month went." />
          </Part>
          <Part title="The numbers">
            <dl className="nums">
              {update.numbers.map((n) => (
                <div key={n.label} data-line={`${n.label}: ${n.value} (${n.notes.join('; ')})`}>
                  <dt>{n.label}</dt>
                  <dd className="num">{n.value}</dd>
                  {n.notes.map((note) => (
                    <dd key={note}>
                      <Figures text={note} />
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </Part>
          {(update.mrr.length > 1 || update.cash) && (
            <section className="sheet-two">
              {update.mrr.length > 1 && (
                <div>
                  <h4>MRR since {monthLong(update.mrr[0]!.month)}</h4>
                  <MrrBars months={update.mrr} />
                </div>
              )}
              {update.cash && (
                <div>
                  <h4>Cash ahead, if past growth continues</h4>
                  <CashAhead {...update.cash} />
                </div>
              )}
            </section>
          )}
          <Part title="What went well">
            <Says text={update.well} label="What went well" hint="Add what went well this month." />
          </Part>
          <Part title="What’s hard">
            <Says text={update.hard} label="What’s hard" hint="Add what’s hard right now." />
          </Part>
          {update.changes.length > 0 && (
            <Part title="What changed">
              {update.changes.map((c) => (
                <div key={c.title} className="changes">
                  <h4 data-line={c.title}>{c.title}</h4>
                  <ul>
                    {c.movers.map((m) => (
                      <li key={m.name} data-line={`${m.name}: ${m.change}`}>
                        {m.name} <span className="num">{m.change}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Part>
          )}
          <Part title="Where you can help">
            <Says text="" label="Where you can help" hint={ASK} />
          </Part>
          <p className="from">
            Every figure comes from the saved run of {asOf}
            {run.meta.is_mock ? ' (sample company data)' : ''}.
          </p>
        </article>

        <aside className="rail-desk no-print" aria-label="Send the update">
          <section className="panel card">
            <h2>Send it</h2>
            <button type="button" className="btn btn-primary" onClick={copy}>
              <Copy size={16} aria-hidden="true" /> Copy as email
            </button>
            <button type="button" className="btn" onClick={() => window.print()}>
              <Printer size={16} aria-hidden="true" /> Print or save PDF
            </button>
            <p className="sub">
              Nothing is sent from here. You paste it where you like. Your changes last until you leave this
              page.
            </p>
          </section>
          <section className="panel thin card">
            <div className="card-h">
              <h2>Before you send</h2>
              <StatusChip tone={ready.length === todo.length ? 'gain' : 'mute'}>
                <span className="num">{ready.length}</span> of <span className="num">{todo.length}</span>
              </StatusChip>
            </div>
            <ul className="todo">
              {todo.map(([id, words]) => (
                <li key={id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={ready.includes(id)}
                      onChange={(e) =>
                        setReady((r) => (e.target.checked ? [...r, id] : r.filter((x) => x !== id)))
                      }
                    />
                    <span>{words}</span>
                  </label>
                </li>
              ))}
            </ul>
            {update.gap && (
              <Link href={href('/alerts')} className="text-sm underline underline-offset-4">
                See why the numbers differ
              </Link>
            )}
          </section>
        </aside>
      </div>
      <div className="no-print grid gap-md md:grid-cols-2">
        <ArrivesLater title="Plan vs actual" when="S9">
          “We said $165K; we spent $178K.” This needs a saved plan to compare against, which the engine keeps
          from S9.
        </ArrivesLater>
        <ArrivesLater title="Share link and data room" when="after V1">
          A live link for investors, always on the latest run, and a data room for fundraising.
        </ArrivesLater>
      </div>
    </div>
  );
}
