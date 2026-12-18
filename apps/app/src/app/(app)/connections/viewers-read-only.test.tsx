// S9 chunk B · Viewers are read-only (Arnav, 30 Nov 2026: "every page read-only": a Viewer sees every page,
// and the buttons that change things are greyed out with "Only an Owner or Admin can change this.").
// The server refuses a Viewer's disconnect on its own (tested with the routes); this checks what they see.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { QuickBooksStatusView } from '@/lib/quickbooks/status';
import type { StripeStatusView } from '@/lib/stripe-data/status';
import { QuickBooksRow } from './quickbooks-row';
import { StripeRow } from './stripe-row';

const NOTE = 'Only an Owner or Admin can change this.';

const qbConnected: QuickBooksStatusView = {
  state: 'connected',
  chip: { label: 'Connected', tone: 'gain' },
  lastSyncedAt: '2026-11-30T02:05:00Z',
  note: null,
  progress: null,
  canConnect: false,
  canRefresh: true,
  canDisconnect: true,
};
const qbNotConnected: QuickBooksStatusView = {
  ...qbConnected,
  state: 'not-connected',
  chip: { label: 'Not connected', tone: 'mute' },
  lastSyncedAt: null,
  canConnect: true,
  canRefresh: false,
  canDisconnect: false,
};
const stripeConnected: StripeStatusView = {
  state: 'connected',
  chip: { label: 'Connected', tone: 'gain' },
  lastSyncedAt: '2026-11-30T02:05:00Z',
  note: null,
  progress: null,
  canConnect: false,
  canRefresh: true,
  canDisconnect: true,
};
const stripeNotConnected: StripeStatusView = {
  ...stripeConnected,
  state: 'not-connected',
  chip: { label: 'Not connected', tone: 'mute' },
  lastSyncedAt: null,
  canConnect: true,
  canRefresh: false,
  canDisconnect: false,
};

const list = (row: React.ReactNode) => renderToString(<ul>{row}</ul>);
/** The Disconnect button's opening tag. */
const disconnect = (html: string) => /<button[^>]*>Disconnect<\/button>/.exec(html)?.[0] ?? '';

describe('a Viewer on Connections', () => {
  it('sees Disconnect greyed out on QuickBooks and Stripe, with the note', () => {
    for (const html of [
      list(<QuickBooksRow initial={qbConnected} timeZone="UTC" canManage={false} />),
      list(<StripeRow initial={stripeConnected} timeZone="UTC" canManage={false} />),
    ]) {
      expect(disconnect(html)).toMatch(/disabled=""/);
      expect(html).toContain(NOTE);
    }
  });

  it('sees no way to connect QuickBooks or Stripe, only the note', () => {
    const html = list(<QuickBooksRow initial={qbNotConnected} timeZone="UTC" canManage={false} />);
    expect(html).not.toContain('Connect to QuickBooks');
    expect(html).toContain(NOTE);
    const stripe = list(<StripeRow initial={stripeNotConnected} timeZone="UTC" canManage={false} />);
    expect(stripe).not.toContain('Connect Stripe');
    expect(stripe).toContain(NOTE);
  });

  it('can still ask for fresh numbers (Refresh now only reads)', () => {
    const html = list(<StripeRow initial={stripeConnected} timeZone="UTC" canManage={false} />);
    expect(/<button[^>]*>Refresh now<\/button>/.exec(html)?.[0]).not.toMatch(/disabled=""/);
  });
});

describe('an Owner or Admin on Connections', () => {
  it('has Disconnect and Connect working, and no note', () => {
    const connected = list(<QuickBooksRow initial={qbConnected} timeZone="UTC" canManage />);
    expect(disconnect(connected)).not.toMatch(/disabled=""/);
    expect(connected).not.toContain(NOTE);
    const notYet = list(<QuickBooksRow initial={qbNotConnected} timeZone="UTC" canManage />);
    expect(notYet).toContain('Connect to QuickBooks');
    expect(notYet).not.toContain(NOTE);
    const stripe = list(<StripeRow initial={stripeNotConnected} timeZone="UTC" canManage />);
    expect(stripe).toContain('href="/api/connect/stripe/start"');
    expect(stripe).toContain('Connect Stripe');
    const gone = list(
      <StripeRow initial={{ ...stripeNotConnected, state: 'disconnected' }} timeZone="UTC" canManage />,
    );
    expect(gone).toContain('Reconnect Stripe');
  });
});
