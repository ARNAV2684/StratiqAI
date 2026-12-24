'use client';
/**
 * First look (S4.2.7): how long their money lasts, their own figures, and Nova's track record on their own
 * past months (S12.8.3, the half that waited for onboarding), then into Nova's intro and Home.
 */
import { useFormStatus } from 'react-dom';
import { TrackRecordStrip } from '@/components/nova/track-record-strip';
import type { FirstLookView } from '@/lib/onboarding/first-look';

const RECORD_SUB =
  'Nova went back to the end of each past month, forecast your cash three months on, and checked it against what your bank then held.';
const NO_RECORD =
  'Can you trust the forecast? Nova’s first call is judged three months after your books start. You’ll see each one on Home.';

function Finish({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'Opening…' : label}
    </button>
  );
}

export function FirstLook({
  view,
  finish,
  finishLabel = 'Open StratiqAI',
}: {
  view: FirstLookView | null;
  finish: () => Promise<void>;
  /** The design preview has one more step after this one, so its button says so. */
  finishLabel?: string;
}) {
  const judged = view?.record.items.some((c) => c.projectedCents !== null && c.actualCents !== null);
  return (
    <div className="space-y-lg">
      {view ? (
        <>
          <div className="space-y-xs">
            <p className="text-2xl leading-snug text-ink">{view.headline}</p>
            {view.detail && <p className="text-md text-ink-2">{view.detail}</p>}
          </div>
          <dl className="panel figs" style={{ ['--n' as string]: 2 }} data-slot="first-figures">
            {view.figures.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd className="num">{f.value}</dd>
                {f.note && <dd>{f.note}</dd>}
              </div>
            ))}
          </dl>
          {judged ? (
            <TrackRecordStrip record={view.record} sub={RECORD_SUB} />
          ) : (
            <p className="text-sm text-muted">{NO_RECORD}</p>
          )}
        </>
      ) : (
        <p role="alert" className="note bad">
          Your numbers are saved, but they couldn’t be shown here just now. They’ll be on Home.
        </p>
      )}
      <form action={finish}>
        <Finish label={finishLabel} />
      </form>
    </div>
  );
}
