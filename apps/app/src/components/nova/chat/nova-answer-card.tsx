'use client';
/**
 * S11.4.1 · Nova's answer card for real answers (`NovaAnswer`, from the pipeline): the same parts as the
 * design's card (S2.6.10), drawn from what Nova checked. Every sentence here passed the number checker on the
 * server; the screen adds no number of its own (rule 6) and every figure sits in `<Figures>` or `.num`, so
 * Hide numbers covers it.
 *
 * - "how sure" and its reasons; a small "practice mode" note when the free stand-in wrote the answer
 *   (Arnav, 2 Dec 2026: "Small \"practice mode\" note");
 * - the steps taken, the answer, the figures as tiles (each opens the rows behind it), "What you could do",
 *   what's missing, the "Checked against …" line, one next step, and a refused "do" request's drafts.
 */
import { CheckCircle2, Copy, clsx } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip, useNova } from '@stratiq/ui/nova';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { drillKeyOf } from '@/lib/nova/rows-ref';
import { DrillFigure } from '../drill/drill';

const SURE = {
  high: { label: 'High', tone: 'gain' },
  medium: { label: 'Medium', tone: 'warn' },
  low: { label: 'Low', tone: 'mute' },
} as const;

export const PRACTICE_NOTE = 'Practice mode: a simpler answer, same checked numbers.';

/**
 * The drafts a refused "do" request may come with. "Send to my accountant" is left out for now (Arnav,
 * 2 Dec 2026: "No button for now").
 */
export const shownOffers = (a: NovaAnswer) => (a.offers ?? []).filter((o) => o.kind !== 'send_to_accountant');

export function NovaAnswerCard({ a, onFollowup }: { a: NovaAnswer; onFollowup: (q: string) => void }) {
  const { toast } = useNova();
  const paragraphs = a.text.split(/\n{2,}/).filter((p) => p.trim());
  const offers = shownOffers(a);
  return (
    <article className="panel p-lg" aria-label="Nova’s answer" data-answer-kind={a.kind}>
      {(a.howSure || a.label || a.meta.standIn) && (
        <div className="mb-sm flex flex-wrap items-center gap-xs">
          {a.label && <StatusChip tone="warn">{a.label}</StatusChip>}
          {a.howSure && (
            <StatusChip tone={SURE[a.howSure.level].tone}>
              {SURE[a.howSure.level].label} confidence
            </StatusChip>
          )}
          {a.meta.standIn && <span className="text-xs text-muted">{PRACTICE_NOTE}</span>}
        </div>
      )}

      {a.steps.length > 0 && (
        <ol className="mb-sm space-y-3xs text-sm text-muted" aria-label="What Nova did">
          {a.steps.map((s, i) => (
            <li key={`${i}|${s}`} className="flex items-start gap-2xs">
              <CheckCircle2 size={14} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" />
              <Figures text={s} />
            </li>
          ))}
        </ol>
      )}

      <div className="space-y-xs text-md text-ink">
        {paragraphs.map((p, i) => (
          <p key={i} className={clsx(i === 0 && 'text-lg leading-snug')}>
            <Figures text={p} />
          </p>
        ))}
      </div>

      {a.howSure && a.howSure.reasons.length > 0 && (
        <ul className="mt-xs space-y-3xs text-sm text-muted" aria-label="How sure Nova is">
          {a.howSure.reasons.map((r, i) => (
            <li key={`${i}|${r}`}>
              <Figures text={r} />
            </li>
          ))}
        </ul>
      )}

      {a.clarify && (
        <fieldset className="mt-md">
          <legend className="label mb-xs">{a.clarify.question}</legend>
          <div className="flex flex-wrap gap-xs">
            {a.clarify.options.map((o, i) => (
              <button type="button" key={`${i}|${o}`} className="btn btn-sm" onClick={() => onFollowup(o)}>
                {o}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {a.tiles.length > 0 && (
        <dl
          className={clsx(
            'mt-lg grid gap-0 border-t border-rule',
            a.tiles.length >= 3 ? 'grid-cols-3' : a.tiles.length === 2 ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {a.tiles.map((t, i) => {
            const drill = t.rowsRef ? drillKeyOf(t.rowsRef) : null;
            const value = <span className="num">{t.display}</span>;
            return (
              <div
                key={`${i}|${t.factId}`}
                className={clsx('min-w-0 break-words pt-sm', i % 3 > 0 && 'border-l border-rule pl-sm')}
              >
                <dt className="label text-xs">
                  {t.label}
                  {t.term && t.term !== t.label && <span className="text-muted"> · {t.term}</span>}
                </dt>
                <dd className="mt-2xs text-lg text-ink">
                  {drill ? (
                    // A tile is narrow in the drawer: a long figure ("November 2027") may wrap.
                    <DrillFigure
                      {...drill}
                      label={`${t.label}, ${t.when}`}
                      className="!whitespace-normal text-left"
                    >
                      {value}
                    </DrillFigure>
                  ) : (
                    value
                  )}
                </dd>
                <dd className="text-xs text-muted">
                  <Figures text={t.when} />
                  {t.change && (
                    <>
                      {' · '}
                      <span className="num">{t.change.display}</span>
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {a.suggestions.length > 0 && (
        <div className="mt-lg">
          <h4 className="label mb-xs">What you could do</h4>
          <ol className="list-decimal space-y-2xs pl-lg text-md text-ink marker:text-muted">
            {a.suggestions.map((s, i) => (
              <li key={`${i}|${s.text}`}>
                <Figures text={s.text} />
              </li>
            ))}
          </ol>
        </div>
      )}

      {a.missing.length > 0 && (
        <ul className="well mt-md space-y-2xs p-sm text-sm text-ink-2" aria-label="What Nova couldn’t see">
          {a.missing.map((m, i) => (
            <li key={`${i}|${m.kind}`}>
              <Figures text={m.message} />
              {m.fix && (
                <span className="text-muted">
                  {' '}
                  <Figures text={m.fix} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {a.evidence && (
        <p className="mt-md text-xs text-muted">
          <Figures text={a.evidence.text} />
        </p>
      )}

      {offers.length > 0 && (
        <div className="mt-lg space-y-sm">
          {offers.map((o, i) => (
            <div key={`${i}|${o.kind}`} className="well space-y-2xs p-md text-sm">
              <div className="font-medium text-ink">{o.title}</div>
              <p className="whitespace-pre-line text-ink-2">
                <Figures text={o.body} />
              </p>
              <button
                type="button"
                className="btn btn-sm mt-xs"
                onClick={() => {
                  void navigator.clipboard?.writeText(o.body);
                  toast('Copied. Nothing was sent.', 'arc');
                }}
              >
                <Copy size={14} aria-hidden="true" /> Copy
              </button>
            </div>
          ))}
        </div>
      )}

      {a.nextStep && (
        <div className="mt-lg">
          <button type="button" className="btn btn-sm" onClick={() => onFollowup(a.nextStep!.question)}>
            {a.nextStep.label}
          </button>
        </div>
      )}
    </article>
  );
}
