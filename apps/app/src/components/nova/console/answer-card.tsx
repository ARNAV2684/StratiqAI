'use client';
/**
 * Nova's answer card (S2.6.10), from Nova's AnswerCard with the competitor study's parts: the steps taken,
 * the answer, metric tiles, "What you could do", one read-only next step, source chips, "Checked against
 * N rows", a "how sure" chip, Show the math and Send to my accountant. A clarifying question (S2.6.11) and
 * a draft for "do" requests (S2.8.5) use the same card.
 */
import { useRouter } from 'next/navigation';
import { clsx } from '@stratiq/ui/nova/kit';
import { CheckCircle2, Send } from '@stratiq/ui/nova/kit';
import { Figures, MathReveal, MiniProjection, StatusChip, count, useNova } from '@stratiq/ui/nova';
import { useViewHref } from '../shell/view-href';
import type { Answer } from './answers';

const SURE_TONE = { High: 'gain', Medium: 'warn', Low: 'mute' } as const;

export function AnswerCard({ a, onFollowup }: { a: Answer; onFollowup: (q: string) => void }) {
  const router = useRouter();
  const href = useViewHref();
  const { openConsole, toast } = useNova();
  return (
    <article className="panel p-lg" aria-label="Nova’s answer">
      <div className="mb-sm flex flex-wrap items-center gap-xs">
        {a.verdict && (
          <StatusChip tone={a.verdict.tone}>
            <Figures text={a.verdict.label} />
          </StatusChip>
        )}
        <StatusChip tone={SURE_TONE[a.sure.level]}>
          {a.sure.level} confidence: <Figures text={a.sure.reason} />
        </StatusChip>
        <StatusChip>Demo answer</StatusChip>
      </div>

      {a.steps.length > 0 && (
        <ol className="mb-sm space-y-3xs text-sm text-muted" aria-label="What Nova did">
          {a.steps.map((s) => (
            <li key={s} className="flex items-start gap-2xs">
              <CheckCircle2 size={14} aria-hidden="true" className="mt-[3px] shrink-0 text-ok" />
              <Figures text={s} />
            </li>
          ))}
        </ol>
      )}

      <h3 className="text-xl leading-snug">
        <Figures text={a.headline} />
      </h3>
      <div className="mt-xs space-y-xs text-md text-ink-2">
        {a.body.map((b) => (
          <p key={b}>
            <Figures text={b} />
          </p>
        ))}
      </div>

      {a.clarify && (
        <fieldset className="mt-md">
          <legend className="label mb-xs">{a.clarify.question}</legend>
          <div className="flex flex-wrap gap-xs">
            {a.clarify.options.map((o) => (
              <button
                type="button"
                key={o.label}
                className="btn btn-sm"
                onClick={() => onFollowup(o.question)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {a.tiles && (
        <dl
          className={clsx(
            'mt-lg grid gap-0 border-t border-rule',
            a.tiles.length >= 3 ? 'grid-cols-3' : 'grid-cols-2',
          )}
        >
          {a.tiles.map((s, i) => (
            <div key={s.label} className={clsx('pt-sm', i > 0 && 'border-l border-rule pl-sm')}>
              <dt className="label text-xs">
                <Figures text={s.label} />
              </dt>
              <dd
                className={clsx(
                  'num mt-2xs text-lg',
                  s.tone === 'gain' && 'text-ok',
                  s.tone === 'warn' && 'text-warn',
                  s.tone === 'risk' && 'text-bad',
                  !s.tone && 'text-ink',
                )}
              >
                {s.value}
              </dd>
              {s.sub && (
                <dd className="text-xs text-muted">
                  <Figures text={s.sub} />
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}

      {a.chart && (
        <figure className="well mt-lg p-sm">
          <MiniProjection base={a.chart.base} alt={a.chart.alt} altLabel={a.chart.altLabel} />
        </figure>
      )}

      {a.todo && (
        <div className="mt-lg">
          <h4 className="label mb-xs">What you could do</h4>
          <ol className="list-decimal space-y-2xs pl-lg text-md text-ink marker:text-muted">
            {a.todo.map((t) => (
              <li key={t.text}>
                <Figures text={t.text} />
                {t.figure && <span className="num text-muted"> · {t.figure}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {a.draft && (
        <div className="well mt-lg space-y-2xs p-md text-sm">
          <div className="text-muted">Draft to {a.draft.to}</div>
          <div className="font-medium text-ink">
            <Figures text={a.draft.subject} />
          </div>
          <p className="text-ink-2">
            <Figures text={a.draft.body} />
          </p>
          <button
            type="button"
            className="btn btn-sm mt-xs"
            onClick={() => {
              void navigator.clipboard?.writeText(`${a.draft!.subject}\n\n${a.draft!.body}`);
              toast('Copied. Nothing was sent.', 'arc');
            }}
          >
            Copy the draft
          </button>
        </div>
      )}

      {(a.sources.length > 0 || a.checked_rows > 0) && (
        <div className="mt-md flex flex-wrap items-center gap-xs text-xs text-muted">
          {a.sources.map((s) => (
            <StatusChip key={s} tone="arc">
              <Figures text={s} />
            </StatusChip>
          ))}
          {a.checked_rows > 0 && <span className="num">Checked against {count(a.checked_rows)} rows</span>}
        </div>
      )}

      {a.math.length > 0 && (
        <div className="mt-md">
          <MathReveal lines={a.math} />
        </div>
      )}

      <div className="mt-lg flex flex-wrap gap-xs">
        {a.next && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              openConsole(false);
              router.push(href(a.next!.to));
            }}
          >
            {a.next.label}
          </button>
        )}
        {!a.clarify && !a.draft && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              toast(
                'Sent to your accountant with the numbers and the steps. (Practice: nothing left the app.)',
                'arc',
              )
            }
          >
            <Send size={15} aria-hidden="true" /> Send to my accountant
          </button>
        )}
      </div>

      {a.followups && (
        <div className="mt-md flex flex-wrap gap-xs">
          {a.followups.map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => onFollowup(f)}
              className="btn btn-sm btn-quiet border-rule"
            >
              {f}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
