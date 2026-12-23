// What each onboarding step puts on the screen: the way forward, and what it says when something is wrong.
import { renderToString } from 'react-dom/server';
import { practiceRun } from '@stratiq/mock-run';
import { describe, expect, it, vi } from 'vitest';
import { firstLookView } from '@/lib/onboarding/first-look';
import type { ReadingView } from '@/lib/onboarding/reading';
import { ConnectStep } from './connect-step';
import { FirstLook } from './first-look';
import { ReadingLive } from './reading-live';

const nothing = vi.fn(async () => {});
const reading = (change: Partial<ReadingView>) =>
  renderToString(
    <ReadingLive
      initial={{ state: 'reading', sources: [], problem: null, about: null, ...change }}
      check={vi.fn()}
      retry={vi.fn()}
      skipStripe={nothing}
    />,
  );
const stripe = (connected: boolean, problem: string | null = null) =>
  renderToString(
    <ConnectStep
      provider="Stripe"
      why="Why"
      reads={['Invoices']}
      connected={connected}
      problem={problem}
      button={<a href="/go">Connect Stripe</a>}
      skip={{ label: 'I don’t use Stripe', action: nothing }}
      next="/onboarding/reading"
    />,
  );

describe('connecting', () => {
  it('offers one button and the way past it, then only Continue', () => {
    expect(stripe(false)).toContain('Connect Stripe');
    expect(stripe(false)).toContain('I don’t use Stripe');
    expect(stripe(false)).not.toContain('Continue');
    expect(stripe(true)).toContain('href="/onboarding/reading"');
    expect(stripe(true)).not.toContain('href="/go"');
    expect(stripe(true)).not.toContain('I don’t use Stripe');
  });

  it('says why the last try failed, until it is connected', () => {
    expect(stripe(false, 'You cancelled.')).toContain('You cancelled.');
    expect(stripe(true, 'You cancelled.')).not.toContain('You cancelled.');
  });
});

describe('reading', () => {
  it('opens the first look only when it is done', () => {
    expect(reading({})).not.toContain('See your first look');
    expect(reading({ state: 'working-out' })).not.toContain('See your first look');
    expect(reading({ state: 'done' })).toContain('href="/onboarding/first-look"');
  });

  it('a failure can be tried again; only Stripe can be left out', () => {
    const quickbooks = reading({ state: 'failed', problem: 'It stopped.', about: 'quickbooks' });
    expect(quickbooks).toContain('It stopped.');
    expect(quickbooks).toContain('Try again');
    expect(quickbooks).not.toContain('Carry on without Stripe');
    expect(reading({ state: 'failed', about: 'stripe' })).toContain('Carry on without Stripe');
  });

  it('a broken connection leads back to its step', () => {
    expect(reading({ state: 'reconnect', about: 'quickbooks' })).toContain('href="/onboarding/quickbooks"');
  });
});

describe('the first look', () => {
  it('shows the track record beside the numbers', () => {
    const html = renderToString(<FirstLook view={firstLookView(practiceRun, true)} finish={nothing} />);
    expect(html).toContain('Can you trust the forecast?');
    expect(html).toContain('Open StratiqAI');
  });

  it('says when the record starts for a company with no judged call yet', () => {
    const view = { ...firstLookView(practiceRun, true), record: { calls: 0, hits: 0, items: [] } };
    expect(renderToString(<FirstLook view={view} finish={nothing} />)).toContain('three months after');
  });

  it('can be finished even when the numbers can’t be shown', () => {
    expect(renderToString(<FirstLook view={null} finish={nothing} />)).toContain('Open StratiqAI');
  });
});
