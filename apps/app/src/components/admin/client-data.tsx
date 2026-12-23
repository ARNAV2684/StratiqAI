import { refreshClientAction } from '@/app/admin/(console)/actions';
import { ActionForm } from '@/components/action-form';
import { SOURCE_NAMES, type Source, type SourceHealth, type SyncRow } from '@/lib/admin/client-health';
import { a, Badge, formatDate, StatusBadge } from './ui';

const KINDS: Record<string, string> = { first_load: 'First load', nightly: 'Nightly', refresh: 'Refresh' };
const RESULTS: Record<string, string> = { succeeded: 'Worked', failed: 'Failed', running: 'Running' };

function took(run: SyncRow): string {
  if (!run.finished_at) return '—';
  const seconds = Math.round((Date.parse(run.finished_at) - Date.parse(run.started_at)) / 1000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

/** A client's QuickBooks and Stripe: is it working, when was it last read, and "Refresh now". No numbers. */
export function ClientData({
  companyId,
  health,
  runs,
  canRefresh,
}: {
  companyId: string;
  health: SourceHealth[];
  /** The newest syncs first. */
  runs: SyncRow[];
  canRefresh: boolean;
}) {
  return (
    <section className={`mt-6 ${a.card}`} aria-labelledby="data-heading">
      <h2 id="data-heading" className={a.h2}>
        Their data
      </h2>
      <p className={`mt-1 text-sm ${a.muted}`}>Whether it is working. The numbers themselves stay hidden.</p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {health.map((h) => (
          <div key={h.source} data-source={h.source}>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{SOURCE_NAMES[h.source]}</h3>
              <Badge tone={h.tone}>{h.label}</Badge>
            </div>
            <p className={`mt-1 text-sm ${a.muted}`}>
              Last read (UTC): {h.lastSyncedAt ? formatDate(h.lastSyncedAt) : 'never'}
            </p>
            {h.problem ? <p className="mt-2 text-sm">{h.problem}</p> : null}
            {canRefresh && h.canRefresh ? (
              <ActionForm
                action={refreshClientAction}
                submitLabel="Refresh now"
                pendingLabel="Starting…"
                className="mt-3 space-y-3"
                buttonClassName={a.buttonQuiet}
              >
                <input type="hidden" name="company_id" value={companyId} />
                <input type="hidden" name="source" value={h.source} />
              </ActionForm>
            ) : null}
          </div>
        ))}
      </div>

      <h3 className="mt-6 text-sm font-medium">Latest syncs</h3>
      {runs.length === 0 ? (
        <p className={`mt-1 text-sm ${a.muted}`}>No syncs yet.</p>
      ) : (
        <div role="region" aria-label="Latest syncs" tabIndex={0} className="relative overflow-x-auto">
          <table className="mt-2 w-full border-collapse" data-testid="syncs-table">
            <thead>
              <tr>
                <th className={a.th}>Started (UTC)</th>
                <th className={a.th}>Source</th>
                <th className={a.th}>Kind</th>
                <th className={a.th}>Result</th>
                <th className={a.th}>Took</th>
                <th className={a.th}>Why it failed</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td className={`${a.td} whitespace-nowrap`}>{formatDate(run.started_at)}</td>
                  <td className={a.td}>{SOURCE_NAMES[run.source as Source] ?? run.source}</td>
                  <td className={a.td}>{KINDS[run.kind] ?? run.kind}</td>
                  <td className={a.td}>
                    <StatusBadge status={run.status} label={RESULTS[run.status]} />
                  </td>
                  <td className={`${a.td} whitespace-nowrap`}>{took(run)}</td>
                  <td className={`${a.td} break-words`}>{run.error ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
