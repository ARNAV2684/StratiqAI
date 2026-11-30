'use client';
/**
 * One of Home's four cards (S9.2.2), with "explain" (S9.4.1) and "Ask about this" (S9.4.2). The card only
 * formats the saved figures `homeCards` looked up (`lib/home/cards.ts`); it never calculates (rule 6).
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from '@stratiq/ui/nova/kit';
import { Sparkline, cents, count, monthCount, monthLong, monthShort, monthsX100 } from '@stratiq/ui/nova';
import type { Figure, HomeCard } from '@/lib/home/cards';
import { prefillNova } from '@/lib/nova/prefill';
import { DrillFigure } from '../drill/drill';
import { useViewHref } from '../shell/view-href';

/** A card's saved figure, clickable to see the rows behind it (S9.3.4). */
const Drill = ({ f, label, children }: { f: Figure; label: string; children: ReactNode }) => (
  <DrillFigure metric={f.metric} period={f.period} scenario={f.scenario} label={label}>
    {children}
  </DrillFigure>
);

/** A saved figure in words, by its unit. A missing figure is "—", never zero. */
export function figureText(f: Figure | undefined): string {
  if (!f || f.value === null) return '—';
  switch (f.unit) {
    case 'cents':
      return cents(f.value);
    case 'months_x100':
      return monthsX100(f.value);
    case 'yyyymm':
      return monthLong(f.value);
    case 'count':
      return f.metric.endsWith('_months_from_now') ? monthCount(f.value) : count(f.value);
    default:
      return '—';
  }
}

/** The runway card's headline, from its saved status: "24+ months" when it lasts the whole forecast. */
function headline(card: HomeCard): string {
  if (card.id !== 'runway') return figureText(card.main);
  if (card.status === 'more_than_24_months') return '24+ months';
  if (card.status === 'out_of_cash_now') return 'Out of cash';
  return figureText(card.main);
}

export function HomeCardView({
  card,
  headingLevel: Heading = 'h3',
}: {
  card: HomeCard;
  /** Shared by Home and Cash Forecast: the page says where the card sits in its outline (lesson E17). */
  headingLevel?: 'h2' | 'h3' | 'h4';
}) {
  const href = useViewHref();
  const values = card.series.map((f) => f.value).filter((v): v is number => v !== null);
  return (
    <article data-nova={`card-${card.id}`} className="flex h-full flex-col p-lg">
      <Heading className="text-md">{card.title}</Heading>
      <p className="text-xs text-muted">{card.plain}</p>

      <div className="mt-md flex items-end justify-between gap-xs">
        <Drill f={card.main} label={`${card.title}, ${card.when}`}>
          <span className="num text-3xl tracking-[-0.03em] text-ink">{headline(card)}</span>
        </Drill>
        {values.length > 1 && (
          <Sparkline data={values} color={card.upIsGood ? 'var(--color-cool)' : 'var(--color-ink-2)'} />
        )}
      </div>

      {card.id === 'runway' ? (
        <dl className="mt-2xs text-xs text-muted">
          {card.runsOut?.value !== null && card.status === 'runs_out' && (
            <div className="flex gap-2xs">
              <dt>Runs out</dt>
              <dd className="text-ink-2">{figureText(card.runsOut)}</dd>
            </div>
          )}
          <div className="flex gap-2xs">
            <dt>Current runway</dt>
            <dd className="num text-ink-2">{figureText(card.current)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2xs text-xs text-muted">{card.when}</p>
      )}

      {card.previous && (
        <p data-slot="compare" className="mt-xs border-t border-rule pt-xs text-xs text-muted">
          {card.previous.kind === 'figure' ? (
            <>
              {monthShort(card.previous.figure.period)}:{' '}
              <Drill
                f={card.previous.figure}
                label={`${card.title}, ${monthLong(card.previous.figure.period)}`}
              >
                <span className="num text-ink-2">{figureText(card.previous.figure)}</span>
              </Drill>
            </>
          ) : (
            card.previous.note
          )}
        </p>
      )}

      <details className="group mt-sm text-sm">
        <summary className="cursor-pointer text-ink-2 underline decoration-rule-2 underline-offset-4">
          Explain this number<span className="sr-only">: {card.title}</span>
        </summary>
        <div className="mt-xs space-y-sm rounded-card bg-paper-3 p-sm">
          <p className="text-xs text-muted">
            Technical name: <span className="text-ink-2">{card.technical}</span>
          </p>
          {card.maths.map((block) => (
            <div key={block.formula}>
              <p className="text-xs text-ink">{block.formula}</p>
              <dl className="mt-3xs">
                {block.steps.map((s) => (
                  <div key={s.label} className="flex justify-between gap-sm text-xs">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="num whitespace-nowrap text-ink-2">{figureText(s.figure)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </details>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-xs pt-sm">
        <button type="button" className="btn btn-sm" onClick={() => prefillNova(card.ask)}>
          Ask about this<span className="sr-only">: {card.title}</span>
        </button>
        {card.more && (
          <Link
            href={href(card.more)}
            className="inline-flex items-center gap-3xs text-sm text-ink-2 hover:text-ink"
          >
            More details <ArrowRight size={14} aria-hidden="true" />
            <span className="sr-only"> about {card.title}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
