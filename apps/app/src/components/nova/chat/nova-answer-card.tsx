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
 *
 * S11.8.5 (chunk H), each part as Arnav directed it on 2 Dec 2026 (multiple choice, shown running first):
 * - "how sure" with its reason beside the chip, at the top ("Beside the chip, at the top");
 * - an answer from older numbers says so ("Top, plus older answers' own date");
 * - the steps folded into one line under the answer ("Fold into one line");
 * - tiles named in plain words, the term on its own line ("Plain words, then the term");
 * - the follow-up question once, over its buttons ("Once, large, over the buttons");
 * - the accountant's note shown to copy, never sent ("Show the note, copy only").
 *
 * S11.4.2, S11.4.3 (chunk I), Arnav, 2 Dec 2026:
 * - the evidence line is a chip that opens the rows behind the headline figure ("Turn that line into a chip");
 * - an "Ask about this" answer that used numbers saved after the page opened says so ("Answer that number, say
 *   if it changed").
 */
import type { ReactNode } from 'react';
import { CheckCircle2, ChevronRight, Copy, clsx } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip, dayLong, useNova } from '@stratiq/ui/nova';
import type { NovaAnswer } from '@/lib/nova/chat-types';
import { drillKeyOf } from '@/lib/nova/rows-ref';
import { DrillFigure, useDrillOpen } from '../drill/drill';
import { MemoryChips } from '../memory/memory-chips';
import { AnswerVisuals } from './answer-visuals';
import { RecordsTable } from './records-table';

export const REFRESHED_NOTE =
  'Your numbers were refreshed after this page opened, so this answer uses the newer ones.';

/** Fix (5 Dec 2026) · Arnav, 5 Dec 2026: "Two wordings (Recommended)": the chat's own note. */
export const CHAT_REFRESHED_NOTE =
  'Your numbers were refreshed since this chat began, so this answer uses the newer ones.';

const SURE = {
  high: { label: 'High', tone: 'gain' },
  medium: { label: 'Medium', tone: 'warn' },
  low: { label: 'Low', tone: 'mute' },
} as const;

export const PRACTICE_NOTE = 'Practice mode: a simpler answer, same checked numbers.';

/**
 * The drafts a refused "do" request may come with. "Send to my accountant" never sends anything (Arnav,
 * 2 Dec 2026: "No button for now"); its note shows to copy, under its own name ("Show the note, copy only").
 */
export const ACCOUNTANT_NOTE = 'A note for your accountant';
export const shownOffers = (a: NovaAnswer) =>
  (a.offers ?? []).map((o) => (o.kind === 'send_to_accountant' ? { ...o, title: ACCOUNTANT_NOTE } : o));

/** The plain words with a capital letter: "how many months…" → "How many months…". */
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function NovaAnswerCard({
  a,
  onFollowup,
  currentAsOf = null,
  refreshed = false,
  newerSinceChat = false,
  actions = null,
}: {
  a: NovaAnswer;
  onFollowup: (q: string) => void;
  /** The day today's numbers reach (the latest run's "data as of"); an answer from older numbers says so. */
  currentAsOf?: string | null;
  /** An "Ask about this" answer that used numbers saved after the page opened (S11.4.3). */
  refreshed?: boolean;
  /** The first answer in a chat after newer numbers were saved (fix, 5 Dec 2026). "Ask about this"'s note wins. */
  newerSinceChat?: boolean;
  /** S11.4.5: the thumbs and "Copy answer" row, at the foot of the card. */
  actions?: ReactNode;
}) {
  const { toast } = useNova();
  const openRows = useDrillOpen();
  // Plain words only (fix, 5 Dec 2026): bold marks and bullet dashes a model may write are dropped, never shown.
  const paragraphs = a.text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*•]\s+/gm, ''))
    .filter((p) => p.trim());
  const offers = shownOffers(a);
  const older = !!currentAsOf && !!a.dataAsOf && a.dataAsOf < currentAsOf;
  const reasons = a.howSure?.reasons ?? [];
  // The evidence line counts the rows behind the headline figure; its chip opens those rows.
  const headline = a.evidence ? a.tiles.find((t) => t.factId === a.evidence!.factId) : undefined;
  const headlineRows = headline?.rowsRef ? drillKeyOf(headline.rowsRef) : null;
  const chatNote = newerSinceChat && !refreshed;
  // The bookkeeping note (records not in US dollars) goes last, so the notes that change the answer show first.
  const notes = [...a.missing].sort(
    (x, y) => Number(x.kind === 'non_usd_left_out') - Number(y.kind === 'non_usd_left_out'),
  );
  return (
    <article className="panel p-lg" aria-label="Nova’s answer" data-answer-kind={a.kind}>
      {(a.howSure || a.label || a.meta.standIn || older || refreshed || chatNote) && (
        <div className="mb-sm space-y-2xs">
          {(a.label || a.howSure) && (
            // The chips sit inline, so the reason runs on beside them and wraps under its own first line.
            <p className="text-sm leading-relaxed text-muted">
              {a.label && (
                <span className="mr-2xs inline-block align-middle">
                  <StatusChip tone="warn">{a.label}</StatusChip>
                </span>
              )}
              {a.howSure && (
                <span className="mr-2xs inline-block align-middle">
                  <StatusChip tone={SURE[a.howSure.level].tone}>
                    {SURE[a.howSure.level].label} confidence
                  </StatusChip>
                </span>
              )}
              {reasons.map((r, i) => (
                <span key={`${i}|${r}`}>
                  {i === 0 ? <span aria-hidden="true">· </span> : ' '}
                  <Figures text={r} />
                </span>
              ))}
            </p>
          )}
          {older && <p className="text-xs text-muted">From numbers as of {dayLong(a.dataAsOf!)}</p>}
          {refreshed && <p className="text-xs text-ink-2">{REFRESHED_NOTE}</p>}
          {chatNote && <p className="text-xs text-ink-2">{CHAT_REFRESHED_NOTE}</p>}
          {a.meta.standIn && <p className="text-xs text-muted">{PRACTICE_NOTE}</p>}
        </div>
      )}

      <div className="space-y-xs text-md text-ink">
        {paragraphs.map((p, i) => (
          <p key={i} className={clsx(i === 0 && 'text-lg leading-snug')}>
            <Figures text={p} />
          </p>
        ))}
      </div>

      {a.steps.length > 0 && (
        <details className="group mt-xs text-sm text-muted">
          <summary className="inline-flex min-h-[32px] cursor-pointer list-none items-center gap-3xs hover:text-ink [&::-webkit-details-marker]:hidden">
            <ChevronRight
              size={14}
              aria-hidden="true"
              className="shrink-0 transition-transform duration-short group-open:rotate-90"
            />
            <span>
              How Nova got this · <span className="num">{a.steps.length}</span>&nbsp;steps
            </span>
          </summary>
          <ol className="mt-2xs space-y-3xs" aria-label="What Nova did">
            {a.steps.map((s, i) => (
              <li key={`${i}|${s}`} className="flex items-start gap-2xs">
                <CheckCircle2 size={14} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" />
                <Figures text={s} />
              </li>
            ))}
          </ol>
        </details>
      )}

      {a.clarify && (
        <fieldset className="mt-md">
          {/* The question is the answer's own sentence, just above, in large type: said once (Arnav, 2 Dec
              2026: "Once, large, over the buttons"); screen readers still hear it with the buttons. */}
          <legend className="sr-only">{a.clarify.question}</legend>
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
                  <span className="block">{capital(t.label)}</span>
                  {t.term && t.term !== t.label && <span className="block text-muted">{t.term}</span>}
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

      {/* Fix (Arnav, 5 Dec 2026: "in columns or in visualizations"): charts, bars and side-by-side tables. */}
      {a.visuals && a.visuals.length > 0 && <AnswerVisuals visuals={a.visuals} />}

      {/* Fix (Arnav, 5 Dec 2026: "Table with bars"): the records behind the answer, never one long paragraph. */}
      {a.records && a.records.length > 0 && <RecordsTable records={a.records} />}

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
        // Fix (Arnav, 5 Dec 2026: "By seeing so many numbers, he will get confused"): the first two notes show;
        // the rest fold away behind "More notes on these numbers".
        <div className="well mt-md p-sm text-sm text-ink-2" aria-label="What Nova couldn’t see">
          <ul className="space-y-2xs">
            {notes.slice(0, 2).map((m, i) => (
              <MissingNote key={`${i}|${m.kind}`} m={m} />
            ))}
          </ul>
          {notes.length > 2 && (
            <details className="group mt-2xs">
              <summary className="inline-flex min-h-[32px] cursor-pointer list-none items-center gap-3xs text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  size={14}
                  aria-hidden="true"
                  className="shrink-0 transition-transform duration-short group-open:rotate-90"
                />
                More notes on these numbers
              </summary>
              <ul className="mt-2xs space-y-2xs">
                {notes.slice(2).map((m, i) => (
                  <MissingNote key={`${i}|${m.kind}`} m={m} />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {a.evidence && (
        <p className="mt-md text-xs text-muted">
          {openRows && headline && headlineRows ? (
            <button
              type="button"
              data-slot="evidence-chip"
              className="chip chip-reading inline-flex items-center gap-3xs hover:border-cool"
              onClick={() => openRows({ key: headlineRows, label: `${headline.label}, ${headline.when}` })}
            >
              <Figures text={a.evidence.text.replace(/\.$/, '')} />
              <ChevronRight size={12} aria-hidden="true" />
              <span className="sr-only">{`: see the rows behind ${headline.label}, ${headline.when}`}</span>
            </button>
          ) : (
            <Figures text={a.evidence.text} />
          )}
        </p>
      )}

      {/* S12.4.3: the memories Nova was given (ids only on the answer, chunk C); each chip opens its memory. */}
      {a.recalled && a.recalled.length > 0 && (
        <div className="mt-md">
          <MemoryChips ids={a.recalled.map((r) => r.memoryId)} />
        </div>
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
      {actions}
    </article>
  );
}

function MissingNote({ m }: { m: NovaAnswer['missing'][number] }) {
  return (
    <li>
      <Figures text={m.message} />
      {m.fix && (
        <span className="text-muted">
          {' '}
          <Figures text={m.fix} />
        </span>
      )}
    </li>
  );
}
