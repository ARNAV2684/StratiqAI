import { useNavigate } from 'react-router-dom';
import { BookmarkPlus, FlaskConical, Send } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { MathReveal, StatusChip } from '@/components/ui';
import MiniProjection from '@/components/MiniProjection';
import { useApp } from '@/state/app';
import { useNova } from './store';
import type { Answer } from './brain';

const VERDICT_TONE = { yes: 'gain', yesbut: 'warn', no: 'risk', info: 'arc', watch: 'warn' } as const;

export default function AnswerCard({ a, onFollowup }: { a: Answer; onFollowup: (q: string) => void }) {
  const nav = useNavigate();
  const { remember, toast } = useApp();
  const openConsole = useNova((s) => s.openConsole);

  return (
    <article className="panel p-lg">
      {a.verdict && (
        <div className="mb-sm">
          <StatusChip tone={VERDICT_TONE[a.verdict.tone]}>{a.verdict.label}</StatusChip>
        </div>
      )}
      <h3 className="text-xl leading-snug">{a.headline}</h3>
      <div className="mt-xs space-y-xs text-md text-ink-2">
        {a.body.map((b) => (
          <p key={b}>{b}</p>
        ))}
      </div>

      {a.stats && (
        <dl className={clsx('mt-lg grid gap-0 border-t border-rule', a.stats.length >= 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {a.stats.map((s, i) => (
            <div key={s.label} className={clsx('pt-sm', i > 0 && 'border-l border-rule pl-sm')}>
              <dt className="label text-xs">{s.label}</dt>
              {s.before && <dd className="num mt-2xs text-sm text-muted line-through">{s.before}</dd>}
              <dd className={clsx('num mt-2xs text-lg', s.tone === 'gain' && 'text-ok', s.tone === 'warn' && 'text-warn', s.tone === 'risk' && 'text-bad', (!s.tone || s.tone === 'arc') && 'text-ink')}>{s.after}</dd>
            </div>
          ))}
        </dl>
      )}

      {a.chart && (
        <figure className="well mt-lg p-sm">
          <figcaption className="flex flex-wrap items-center gap-md text-xs text-muted">
            <span className="flex items-center gap-xs">
              <span aria-hidden="true" className={clsx('w-4', a.chart.alt ? 'border-t border-dashed border-muted' : 'border-t-2 border-cool')} />
              Cash, today’s path
            </span>
            {a.chart.alt && (
              <span className="flex items-center gap-xs">
                <span aria-hidden="true" className="w-4 border-t-2 border-cool" />
                {a.chart.altLabel}
              </span>
            )}
          </figcaption>
          <MiniProjection base={a.chart.base} alt={a.chart.alt} altLabel={a.chart.altLabel} />
        </figure>
      )}

      {a.next && (
        <div className="mt-lg">
          <h4 className="label mb-xs">What I’d do</h4>
          <ol className="list-decimal space-y-2xs pl-lg text-md text-ink marker:text-muted">
            {a.next.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </div>
      )}

      {a.math && (
        <div className="mt-md">
          <MathReveal lines={a.math} />
        </div>
      )}

      {a.actions && (
        <div className="mt-lg flex flex-wrap gap-xs">
          {a.actions.map((act, i) => {
            if (act.kind === 'lab')
              return (
                <button type="button" key={i} className="btn btn-primary" onClick={() => { openConsole(false); nav(`/lab?${act.query}`); }}>
                  <FlaskConical size={16} aria-hidden="true" /> {act.label}
                </button>
              );
            if (act.kind === 'route')
              return (
                <button type="button" key={i} className="btn" onClick={() => { openConsole(false); nav(act.to); }}>
                  {act.label}
                </button>
              );
            if (act.kind === 'memory')
              return (
                <button type="button" key={i} className="btn" onClick={() => { remember({ title: act.title, why: act.why, predicted: act.predicted, source: 'nova' }); toast('Saved to Memory. I’ll check how this plays out.', 'gain'); }}>
                  <BookmarkPlus size={16} aria-hidden="true" /> Save to Memory
                </button>
              );
            return (
              <button type="button" key={i} className="btn" onClick={() => toast(`Sent to ${BRAND.accountant} (${BRAND.accountantFirm}) with the numbers and my notes.`, 'arc')}>
                <Send size={15} aria-hidden="true" /> Send to accountant
              </button>
            );
          })}
        </div>
      )}

      {a.followups && (
        <div className="mt-md flex flex-wrap gap-xs">
          {a.followups.map((f) => (
            <button type="button" key={f} onClick={() => onFollowup(f)} className="btn btn-sm btn-quiet border-rule">
              {f}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
