'use client';
/**
 * One of Home's four cards (S9.2.2), with "explain" (S9.4.1) and "Ask about this" (S9.4.2). The card only
 * formats the saved figures `homeCards` looked up (`lib/home/cards.ts`); it never calculates (rule 6).
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, clsx } from '@stratiq/ui/nova/kit';
import { HonestNote, Sparkline, monthLong, monthShort } from '@stratiq/ui/nova';
import { statusKey } from '@stratiq/mock-run';
import type { HomeCard } from '@/lib/home/cards';
import { prefillNova } from '@/lib/nova/prefill';
import { DrillSaved as Drill } from '../drill/drill';
import { figureText } from '@/lib/home/figure-text';
import { useRateDigits } from '@/components/nova/shell/rate-digits';
import { withBack } from '@/lib/shell/back-from';

export { figureText };
import { useViewHref } from '../shell/view-href';
import { useMaybeRun } from '../run-context';

/** The runway card's headline, from its saved status: "24+ months" when it lasts the whole forecast. */
function headline(card: HomeCard, rateDigits: number): string {
  if (card.id !== 'runway') return figureText(card.main, rateDigits);
  if (card.status === 'more_than_24_months') return '24+ months';
  // ADR-0101: never runs out; the month sits on the line below.
  if (card.status === 'cash_flow_positive') return 'Cash-flow positive';
  if (card.status === 'out_of_cash_now') return 'Out of cash';
  return figureText(card.main, rateDigits);
}

export function HomeCardView({
  card,
  headingLevel: Heading = 'h3',
}: {
  card: HomeCard;
  /** Shared by Home and Cash Forecast: the page says where the card sits in its outline (lesson E17). */
  headingLevel?: 'h2' | 'h3' | 'h4';
}) {
  const [rateDigits] = useRateDigits();
  const href = useViewHref();
  const pathname = usePathname() ?? '';
  const values = card.series.map((f) => f.value).filter((v): v is number => v !== null);
  // S9.6.1: the honest state the server read for this figure (real runs); final figures have none.
  const state =
    useMaybeRun()?.facts.statuses?.[statusKey(card.main.metric, card.main.period, card.main.scenario)];
  return (
    <article data-nova={`card-${card.id}`} className="flex h-full flex-col p-lg">
      <Heading className="text-md">{card.title}</Heading>
      <p className="text-xs text-muted">{card.plain}</p>

      <div className="mt-md flex items-end justify-between gap-xs">
        <Drill f={card.main} label={`${card.title}, ${card.when}`}>
          {/* Words ("Cash-flow positive") are longer than a number: smaller, so they stay inside the card. */}
          <span
            className={clsx(
              'num tracking-[-0.03em] text-ink',
              /\d/.test(headline(card, rateDigits)) ? 'text-3xl' : 'text-xl',
            )}
          >
            {headline(card, rateDigits)}
          </span>
        </Drill>
        {values.length > 1 && (
          <Sparkline data={values} color={card.upIsGood ? 'var(--color-cool)' : 'var(--color-ink-2)'} />
        )}
      </div>

      {card.id === 'runway' ? (
        <dl className="mt-2xs text-xs text-muted">
          {card.positive && card.status === 'cash_flow_positive' && (
            <div className="flex gap-2xs">
              <dt>Cash-flow positive by</dt>
              <dd className="text-ink-2">
                <Drill f={card.positive} label="Cash-flow positive month (Base)">
                  {figureText(card.positive, rateDigits)}
                </Drill>
              </dd>
            </div>
          )}
          {card.runsOut?.value !== null && card.status === 'runs_out' && (
            <div className="flex gap-2xs">
              <dt>Runs out</dt>
              <dd className="text-ink-2">
                <Drill f={card.runsOut!} label="Runway if trends continue (Base)">
                  {figureText(card.runsOut, rateDigits)}
                </Drill>
              </dd>
            </div>
          )}
          <div className="flex gap-2xs">
            <dt>Runway at today’s burn</dt>
            <dd className="num text-ink-2">
              {card.current ? (
                <Drill f={card.current} label="Runway at today’s burn">
                  {figureText(card.current, rateDigits)}
                </Drill>
              ) : (
                '—'
              )}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2xs text-xs text-muted">{card.when}</p>
      )}
      {state && (
        <div data-slot="honest-tag">
          <HonestNote state={state} />
        </div>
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
                <span className="num text-ink-2">{figureText(card.previous.figure, rateDigits)}</span>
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
                    <dd className="num whitespace-nowrap text-ink-2">{figureText(s.figure, rateDigits)}</dd>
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
            // Polish item 14: the page it opens shows "Back to" this one.
            href={withBack(href(card.more), pathname)}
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
