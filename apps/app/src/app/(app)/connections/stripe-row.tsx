'use client';
/**
 * The Stripe row of the "Connected" table, live (S6.5.3). Arnav's direction, 27 Nov 2026:
 * - the status lives in this row: the chip is the real status, "Last synced" has the time, and
 *   "Refresh now" sits at the end of the row;
 * - while the first load runs, a short line under the row says what is read so far;
 * - "Disconnect" asks first: "Disconnect Stripe? Your numbers stop updating."
 *
 * `demo` (the design gallery) shows a state without calling the server.
 */
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal, StatusChip } from '@stratiq/ui/nova';
import { syncedAtLabel, type StripeStatusView } from '@/lib/stripe-data/status';

const POLL_MS = 3000;

export function StripeRow({
  initial,
  timeZone,
  canManage,
  demo = false,
}: {
  initial: StripeStatusView;
  timeZone: string;
  /** Owners and admins may disconnect. */
  canManage: boolean;
  demo?: boolean;
}) {
  const [view, setView] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch('/api/connections/stripe/status', { cache: 'no-store' });
    if (res.ok) setView((await res.json()) as StripeStatusView);
  }, []);

  // While Stripe is being read, check every few seconds.
  const moving = view.state === 'reading' || view.state === 'refreshing';
  useEffect(() => {
    if (demo || !moving) return;
    const t = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(t);
  }, [demo, moving, reload]);

  async function refresh() {
    if (demo) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/connections/stripe/refresh', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.status === 202) {
        setView((v) => ({
          ...v,
          state: 'refreshing',
          chip: { label: 'Refreshing', tone: 'arc' },
          canRefresh: false,
        }));
        setMessage(null);
      } else setMessage(body.message ?? 'Refresh didn’t start. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (demo) {
      setConfirming(false);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/connections/stripe/disconnect', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      setConfirming(false);
      if (res.ok) await reload();
      else setMessage(body.message ?? 'Disconnect didn’t finish. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const line = view.progress ?? message ?? view.note;
  return (
    <>
      <tr>
        <th scope="row" className="font-medium">
          Stripe
        </th>
        <td>
          <StatusChip tone={view.chip.tone}>{view.chip.label}</StatusChip>
        </td>
        <td className="text-ink-2">Customers, subscriptions, invoices and payouts</td>
        <td className="num whitespace-nowrap">{syncedAtLabel(view.lastSyncedAt, timeZone)}</td>
        <td className="text-right">
          <div className="flex items-center justify-end gap-sm">
            {view.canRefresh && (
              <button type="button" className="btn" onClick={() => void refresh()} disabled={busy}>
                Refresh now
              </button>
            )}
            {view.canDisconnect && canManage && (
              <button
                type="button"
                className="text-xs text-muted underline underline-offset-2 hover:text-ink"
                onClick={() => setConfirming(true)}
                disabled={busy}
              >
                Disconnect
              </button>
            )}
          </div>
        </td>
      </tr>
      {line && (
        <tr>
          <td colSpan={5} className="pt-0 text-xs text-ink-2" aria-live="polite">
            {line}
          </td>
        </tr>
      )}
      {/* Drawn on the page body, after a click: a table can't hold it (it would break the HTML). */}
      {confirming &&
        createPortal(
          <Modal open={confirming} onClose={() => setConfirming(false)} title="Disconnect Stripe?">
            <p className="text-sm text-ink-2">
              Your numbers stop updating. What StratiqAI has already read is kept, marked as disconnected.
            </p>
            <div className="mt-lg flex justify-end gap-sm">
              <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={busy}>
                Keep it connected
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void disconnect()}
                disabled={busy}
              >
                Disconnect
              </button>
            </div>
          </Modal>,
          document.body,
        )}
    </>
  );
}
