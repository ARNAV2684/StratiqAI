'use client';
/**
 * Stripe in the "Connected" list, live (S6.5.3). Arnav's direction, 27 Nov 2026:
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
import { sourceOn } from '@/lib/connections/source-on';
import { syncedAtLabel, type StripeState, type StripeStatusView } from '@/lib/stripe-data/status';
import { DisconnectButton, ReadOnlyNote } from './read-only';
import { SourceRow } from './source-row';

const POLL_MS = 3000;
/** One-click through the StratiqAI Stripe App (ADR-0103). */
const CONNECT_URL = '/api/connect/stripe/start';

export function StripeRow({
  initial,
  timeZone,
  canManage,
  demo = false,
  message: initialMessage = null,
  onState,
}: {
  initial: StripeStatusView;
  timeZone: string;
  /** Owners and admins may connect and disconnect. */
  canManage: boolean;
  /** What came back from Stripe's page (`?stripe=<result>`), in plain words. */
  message?: string | null;
  demo?: boolean;
  /** Told the state each time it changes, so the picture above the list follows it. */
  onState?: (state: StripeState) => void;
}) {
  const [view, setView] = useState(initial);
  const [message, setMessage] = useState<string | null>(initialMessage);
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
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        uninstallInStripe?: boolean;
      };
      setConfirming(false);
      if (res.ok) {
        await reload();
        // A Stripe App connection ends at Stripe only when the app is uninstalled there (ADR-0103).
        if (body.uninstallInStripe)
          setMessage(
            'Disconnected here. To end access in Stripe too, uninstall the StratiqAI app in your Stripe Dashboard under Settings → Installed apps.',
          );
      } else setMessage(body.message ?? 'Disconnect didn’t finish. Try again.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => onState?.(view.state), [onState, view.state]);

  const line = view.progress ?? message ?? view.note;
  const reconnect = view.state === 'disconnected' || view.state === 'out-of-date';
  return (
    <>
      <SourceRow
        mark="St"
        name="Stripe"
        reads="Customers, subscriptions, invoices and payouts"
        chip={<StatusChip tone={view.chip.tone}>{view.chip.label}</StatusChip>}
        when={
          <>
            Last synced: <span className="num">{syncedAtLabel(view.lastSyncedAt, timeZone)}</span>
          </>
        }
        on={sourceOn(view.state)}
        line={line}
      >
        {view.canConnect &&
          (canManage ? (
            <a className="btn btn-primary btn-sm" href={demo ? undefined : CONNECT_URL}>
              {reconnect ? 'Reconnect Stripe' : 'Connect Stripe'}
            </a>
          ) : (
            <ReadOnlyNote />
          ))}
        {view.canRefresh && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void refresh()}
            disabled={busy}
          >
            Refresh now
          </button>
        )}
        {view.canDisconnect && (
          <DisconnectButton canManage={canManage} busy={busy} onClick={() => setConfirming(true)} />
        )}
      </SourceRow>
      {/* Drawn on the page body, after a click: a list can't hold it. */}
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
