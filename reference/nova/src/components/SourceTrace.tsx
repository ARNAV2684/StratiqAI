// "Trace to source": drills any number down to the payments behind it, and proves they add up.
import { CheckCircle2, AlertTriangle, Send } from 'lucide-react';
import clsx from 'clsx';
import { BRAND } from '@/config/brand';
import { money } from '@/engine/format';
import { traceFor, type TraceId } from '@/engine/trace';
import { useApp } from '@/state/app';
import { Modal } from './ui';

export function TraceLink({ id, label = 'Trace to source', className }: { id: TraceId; label?: string; className?: string }) {
  const openTrace = useApp((s) => s.openTrace);
  return (
    <button type="button" onClick={() => openTrace(id)} className={clsx('link text-sm', className)}>
      {label}
    </button>
  );
}

export default function SourceTrace() {
  const { trace: id, openTrace, toast } = useApp();
  const t = id ? traceFor(id) : null;
  const sources = t ? [...new Set(t.groups.flatMap((g) => g.lines.map((l) => l.source)))] : [];

  return (
    <Modal open={!!t} onClose={() => openTrace(null)} title={t?.title ?? ''} wide>
      {t && (
        <div>
          <p className="-mt-xs text-md text-ink-2">{t.plain}</p>
          <div className="mt-sm flex flex-wrap items-center gap-xs text-sm text-muted">
            Pulled from
            {sources.map((s) => (
              <span key={s} className="chip chip-reading">
                {s}
              </span>
            ))}
          </div>

          <div className="mt-lg max-h-[52dvh] space-y-lg overflow-y-auto pr-2xs">
            {t.groups.map((g) => (
              <section key={g.label}>
                <div className="mb-2xs flex items-baseline justify-between border-b border-rule-2 pb-2xs">
                  <h3 className="text-md">{g.label}</h3>
                  <span className={clsx('num text-sm', g.sign < 0 ? 'text-ok' : 'text-ink')}>
                    {g.sign < 0 ? '−' : ''}
                    {money(g.total)}
                  </span>
                </div>
                <table className="table">
                  <tbody>
                    {g.lines.map((l) => (
                      <tr key={l.ref + l.payee}>
                        <td className="num w-[84px] whitespace-nowrap text-muted">{l.date}</td>
                        <td>
                          <div className="text-ink">{l.payee}</div>
                          <div className="text-xs text-muted">{l.memo}</div>
                        </td>
                        <td className="hidden sm:table-cell">
                          <div className="text-ink-2">{l.source}</div>
                          <div className="num text-xs text-muted">{l.ref}</div>
                        </td>
                        <td className="num text-right text-ink">{money(l.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>

          <div className={clsx('mt-lg flex flex-wrap items-center justify-between gap-sm rounded-card p-md', t.ties ? 'bg-ok-soft' : 'bg-warn-soft')}>
            <div className="flex items-start gap-xs text-sm text-ink">
              {t.ties ? <CheckCircle2 size={18} aria-hidden="true" className="mt-[1px] shrink-0 text-ok" /> : <AlertTriangle size={18} aria-hidden="true" className="mt-[1px] shrink-0 text-warn" />}
              <span>
                {t.ties ? 'Adds up exactly.' : 'Doesn’t add up.'} Transactions total <span className="num">{money(t.total)}</span>; the number on screen is <span className="num">{money(t.expected)}</span>.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                toast(`Sent to ${BRAND.accountant} with all ${t.groups.reduce((a, g) => a + g.lines.length, 0)} source lines.`, 'arc');
                openTrace(null);
              }}
            >
              <Send size={14} aria-hidden="true" /> Send to {BRAND.accountant}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
