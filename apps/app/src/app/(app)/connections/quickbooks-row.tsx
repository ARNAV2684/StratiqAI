'use client';
/**
 * The QuickBooks row of the "Connected" table, live (S7.6.1). Arnav's direction, 29 Nov 2026:
 * - the same as the Stripe row: the chip is the real status, "Last synced" has the time, "Refresh now"
 *   at the end of the row, and "Disconnect" asks first;
 * - before connecting, Intuit's official "Connect to QuickBooks" button, as Intuit supplies it (S7.1.5);
 *   once connected it is hidden and the disconnect link takes its place (Intuit's requirement 1.1);
 * - under the row: the lines read, and whether they match QuickBooks' own reports.
 *
 * `demo` (the practice tour) shows a state without calling the server.
 */
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { Modal, StatusChip } from '@stratiq/ui/nova';
import { syncedAtLabel } from '@/lib/stripe-data/status';
import type { QuickBooksStatusView } from '@/lib/quickbooks/status';

const POLL_MS = 3000;
const CONNECT_URL = '/api/connect/quickbooks/start';

/** Intuit's button, unchanged: its size and both of its states (base and hover). */
function ConnectToQuickBooks({ demo }: { demo: boolean }) {
  return (
    <a
      href={demo ? undefined : CONNECT_URL}
      aria-disabled={demo || undefined}
      className="group inline-block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <Image
        src="/intuit/C2QB_green_btn_med_default.svg"
        alt="Connect to QuickBooks"
        width={223}
        height={36}
        unoptimized
        className="block group-hover:hidden group-focus-visible:hidden"
      />
      <Image
        src="/intuit/C2QB_green_btn_med_hover.svg"
        alt=""
        aria-hidden="true"
        width={223}
        height={36}
        unoptimized
        className="hidden group-hover:block group-focus-visible:block"
      />
    </a>
  );
}

export function QuickBooksRow({
  initial,
  timeZone,
  canManage,
  message: initialMessage = null,
  demo = false,
}: {
  initial: QuickBooksStatusView;
  timeZone: string;
  /** Owners and admins may connect and disconnect. */
  canManage: boolean;
  /** What came back from Intuit's page, in plain words. */
  message?: string | null;
  demo?: boolean;
}) {
  const [view, setView] = useState(initial);
  const [message, setMessage] = useState<string | null>(initialMessage);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch('/api/connections/quickbooks/status', { cache: 'no-store' });
    if (res.ok) setView((await res.json()) as QuickBooksStatusView);
  }, []);

  // While QuickBooks is being read, check every few seconds.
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
      const res = await fetch('/api/connections/quickbooks/refresh', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.status === 202)
        setView((v) => ({
          ...v,
          state: 'refreshing',
          chip: { label: 'Refreshing', tone: 'arc' },
          note: 'Checking QuickBooks for changes…',
          canRefresh: false,
        }));
      else setMessage(body.message ?? 'Refresh didn’t start. Try again in a moment.');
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
      const res = await fetch('/api/connections/quickbooks/disconnect', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      setConfirming(false);
      setMessage(res.ok ? null : (body.message ?? 'Disconnect didn’t finish. Try again.'));
      if (res.ok) await reload();
    } finally {
      setBusy(false);
    }
  }

  const line = view.progress ?? message ?? view.note;
  return (
    <>
      <tr>
        <th scope="row" className="font-medium">
          QuickBooks
        </th>
        <td>
          <StatusChip tone={view.chip.tone}>{view.chip.label}</StatusChip>
        </td>
        <td className="text-ink-2">Ledger, accounts, vendors, the P&amp;L and balance sheet</td>
        <td className="num whitespace-nowrap">{syncedAtLabel(view.lastSyncedAt, timeZone)}</td>
        <td className="text-right">
          <div className="flex items-center justify-end gap-sm">
            {view.canConnect &&
              (canManage ? (
                <ConnectToQuickBooks demo={demo} />
              ) : (
                <span className="text-xs text-muted">An owner or admin can connect it</span>
              ))}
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
          <Modal open={confirming} onClose={() => setConfirming(false)} title="Disconnect QuickBooks?">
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
