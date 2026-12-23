import { StatusChip, cents, monthLong } from '@stratiq/ui/nova';
import type { TrackRecordView } from '@/lib/memory/track-record';

/** Nova's own past cash calls beside what the bank then held (S8.8.1): saved rows, nothing worked out. */
export function TrackRecordStrip({
  record: { calls, hits, items },
  sub = 'Nova’s newest three-month cash calls, against what the bank then held.',
}: {
  record: Pick<TrackRecordView, 'calls' | 'hits' | 'items'>;
  sub?: string;
}) {
  const shown = items.filter((c) => c.projectedCents !== null && c.actualCents !== null).slice(0, 4);
  if (shown.length === 0) return null;
  return (
    <section data-nova="track-record" className="grid gap-sm">
      <div className="sec">
        <div className="push">
          <h2>Can you trust the forecast?</h2>
          <p className="sub">{sub}</p>
        </div>
        {calls !== null && hits !== null && (
          <StatusChip tone="gain">
            <span>
              <span className="num">{hits}</span> of <span className="num">{calls}</span> within{' '}
              <span className="num">10%</span>
            </span>
          </StatusChip>
        )}
      </div>
      <dl className="panel figs" style={{ ['--n' as string]: shown.length }}>
        {shown.map((c) => (
          <div key={c.month}>
            <dt>Called at the end of {monthLong(c.month)}</dt>
            <dd className="num">{cents(c.actualCents)}</dd>
            <dd>
              Nova said <span className="num">{cents(c.projectedCents)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
