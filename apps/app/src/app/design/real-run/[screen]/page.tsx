import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { practiceRun, type SavedRun } from '@stratiq/mock-run';
import { CommandCenter } from '../../../(app)/command/command-center';
import { DecisionLab } from '../../../(app)/lab/decision-lab';
import { HealthCheck } from '../../../(app)/health-check/health-check';
import { CashForecast } from '../../../(app)/forecast/cash-forecast';
import { Revenue } from '../../../(app)/revenue/revenue';
import { Spending } from '../../../(app)/spending/spending';
import { Alerts } from '../../../(app)/alerts/alerts';
import { Memory } from '../../../(app)/memory/memory';
import { Connections } from '../../../(app)/connections/connections';
import { BoardReport } from '../../../(app)/report/board-report';
import { VisualLab } from '../../../(app)/visuals/visual-lab';
import { AskNova } from '../../../(app)/ask/ask-nova';
import { PracticeSettings } from '../../../(app)/settings/settings';
import { RowsTable } from '@/components/nova/drill/rows-table';
import { DrillProvider } from '@/components/nova/drill/drill';
import { NovaConsole } from '@/components/nova/console/nova-console';
import { Wake } from '@/components/nova/intro/wake';
import { NovaShell } from '@/components/nova/nova-shell';
import { PageLoading } from '@/components/nova/page-loading';
import { RunGate } from '@/components/nova/run-gate';
import { RunProvider } from '@/components/nova/run-context';
import { dangerLine, emptyFacts } from '@/lib/run/company-run';
import { runStatuses } from '@/lib/run/real-facts';
import { aiCloudSpendFrom, insightsFrom } from '@stratiq/db/engine-runs';
import { statusKey, type RunFacts } from '@stratiq/mock-run';
import { dataAge } from '@/lib/run/data-age';

const SCREENS = {
  command: ['Command Center', CommandCenter],
  lab: ['Decision Lab', DecisionLab],
  'health-check': ['Health Check', HealthCheck],
  forecast: ['Cash Forecast', CashForecast],
  revenue: ['Revenue', Revenue],
  spending: ['Spending', Spending],
  alerts: ['Alerts', Alerts],
  memory: ['Memory', Memory],
  connections: ['Connections', Connections],
  report: ['Board Report', BoardReport],
  visuals: ['Visual Lab', VisualLab],
  rows: ['Rows', RowsTable],
  // S11.4.1: in the side menu; this preview doesn't answer questions, and the page says so.
  ask: ['Ask Nova', AskNova],
  // S9.5.1 (3 Dec 2026): the menu's Settings opened "page not found" here.
  settings: ['Settings', PracticeSettings],
} as const;

/** The two states that aren't an app page: before the first run, and the short welcome. */
const STATES = { 'still-reading': 'Still reading', welcome: 'Welcome' } as const;

type Slug = keyof typeof SCREENS;
type State = keyof typeof STATES;

const title = (screen: string): string | undefined => SCREENS[screen as Slug]?.[0] ?? STATES[screen as State];

/** Says what this is: practice result rows shown the way a real company's run looks, never anyone's books. */
function PreviewNote() {
  return (
    <div
      data-slot="preview-note"
      role="note"
      className="border-b border-rule bg-accent-soft px-md py-2xs text-center text-sm text-ink"
    >
      <span className="font-medium">Preview.</span> A sample company&apos;s data, shown the way a real
      company&apos;s numbers look before its details arrive.
    </div>
  );
}

const BASE = '/design/real-run';
const TIME_ZONE = 'Asia/Kolkata';
const LAST_SYNC = '2026-11-30T02:05:00Z';

/**
 * A real-shaped run for this preview only: the practice company's result rows under a made-up name, saved
 * as a real run (not the practice run), and with no facts, the way a real company's run looks until chunk G.
 */
const SAMPLE: SavedRun = {
  meta: {
    ...practiceRun.meta,
    run_id: 'preview-real-run',
    trigger: 'nightly',
    is_mock: false,
    input_hash: '',
  },
  company: {
    ...practiceRun.company,
    company_id: 'preview-sample-co',
    name: 'Sample Co',
    is_test_company: false,
  },
  results: practiceRun.results,
  // S9 piece G: what a real run carries: the engine's saved insights and AI and cloud rows.
  facts: {
    ...emptyFacts(),
    insights: insightsFrom(practiceRun.results) as RunFacts['insights'],
    ai_cloud_spend: aiCloudSpendFrom(practiceRun.results),
    runway_danger_cents: dangerLine(practiceRun.results),
  },
};

export function generateStaticParams() {
  return [...Object.keys(SCREENS), ...Object.keys(STATES)].map((screen) => ({ screen }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ screen: string }>;
}): Promise<Metadata> {
  const { screen } = await params;
  const t = title(screen);
  return { title: t ? `${t} · real-run preview · StratiqAI` : 'StratiqAI' };
}

/**
 * S9 chunk A's states, with no sign-in, for Arnav to direct: every app page on a real company's run
 * (`/design/real-run/<page>`: "Not ready yet" where the run has no facts), and the screen a company sees
 * before its first run (`/design/real-run/still-reading`), and its short welcome after the first sign-in
 * (`/design/real-run/welcome`). Made-up company, practice result rows.
 *
 * S9 piece F's states, on any of those pages, with `?state=`:
 * - `failed`: the newest update failed (the note above the last good numbers, or on "still reading");
 * - `partial`: Stripe and QuickBooks not connected (the partial notes);
 * - `broken`: the run couldn't be read (the friendly box);
 * - `loading`: the grey shapes.
 * And piece G's: `first` (one update so far), `quiet` (nothing moved or landed), `short` (an honest tag).
 */
const PREVIEW_STATES = ['failed', 'partial', 'broken', 'loading', 'first', 'quiet', 'short'] as const;

/**
 * What the checks on the books found (the redesign, step 7), in their own words: made up, on the practice
 * company's rows. `quiet`: nothing found; `first`: the list couldn't be read.
 */
const ALERTS: RunFacts['alerts'] = [
  {
    id: 'preview-stale',
    rule: 'data_out_of_date',
    priority: 'high',
    title: 'Stripe data may be out of date',
    message:
      "We couldn't update your Stripe data since November 28, 2026. Your numbers use what we read then.",
    fix: 'Press "Refresh now" on the Connections page. If it fails again, reconnect Stripe.',
    view: { kind: 'page', page: 'connections' },
  },
  {
    id: 'preview-duplicate',
    rule: 'possible_duplicate',
    priority: 'medium',
    title: 'Possible duplicate payment',
    message:
      'Two payments to Brightline Media of $6,000.00, 9 days apart (May 7, 2026 and May 16, 2026). If one is a mistake, your spending is $6,000.00 too high.',
    fix: 'Look at both in QuickBooks. If one is a duplicate, delete or void it there. If both are real, dismiss this with a reason.',
    view: { kind: 'records', metric: 'possible_duplicate_pairs', period: 'as-of', scenario: '' },
  },
  {
    id: 'preview-setup',
    rule: 'setup_entry',
    priority: 'low',
    title: 'Your books start with a setup entry',
    message:
      'Your books start with an opening-balance entry. It sets starting balances and counts as nothing else: not revenue, not spending.',
    fix: "Nothing to do. It's here so the number never surprises you.",
    view: { kind: 'records', metric: 'opening_balance_entries', period: 'as-of', scenario: '' },
  },
];

/**
 * Piece G's facts for the preview (a real company's server reads these): made-up row counts, an earlier update
 * to compare with, and payouts that landed. `first`: only one update so far; `quiet`: nothing moved or landed.
 */
function previewFacts(state: string | undefined): Partial<RunFacts> {
  const evidence = { quickbooks_rows: 1284, stripe_rows: 312, stripe_invoices: 96, synced_at: LAST_SYNC };
  if (state === 'first') return { evidence, since: null, landed: [] };
  if (state === 'quiet')
    return {
      alerts: [],
      evidence,
      since: {
        previous_when: 'Fri, 13 Nov 2026',
        previous_as_of: '2026-11-12',
        previous_created_at: '2026-11-13T02:05:00Z',
        changes: [],
      },
      landed: [],
    };
  return {
    alerts: ALERTS,
    evidence,
    since: {
      previous_when: 'yesterday',
      previous_as_of: '2026-11-18',
      previous_created_at: '2026-11-29T02:05:00Z',
      changes: [
        { metric: 'mrr', period: '2026-10', unit: 'cents', before: 2240000, after: 2080000, change: -160000 },
        {
          metric: 'available_cash',
          period: 'as-of',
          unit: 'cents',
          before: 74066149,
          after: 73646149,
          change: -420000,
        },
      ],
    },
    landed: [
      { date: '2026-11-18', name: 'Stripe payout', amount: 1250000, direction: 'in', source: 'stripe' },
      { date: '2026-11-17', name: 'Juniper Bio', amount: 480000, direction: 'in', source: 'quickbooks' },
    ],
  };
}
type PreviewState = (typeof PREVIEW_STATES)[number];
const FAILED_AT = '2026-11-30T20:40:00Z';

export default async function RealRunPreview({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<{ state?: string }>;
}) {
  const { screen } = await params;
  if (!title(screen)) notFound();
  const asked = (await searchParams).state;
  const state = PREVIEW_STATES.find((s) => s === asked) as PreviewState | undefined;
  const run =
    screen === 'still-reading'
      ? null
      : {
          ...SAMPLE,
          meta: { ...SAMPLE.meta, created_at: '2026-11-30T02:05:00Z' },
          facts: {
            ...SAMPLE.facts,
            ...previewFacts(state),
            // `short`: the tag a company with under 6 months of history sees on its runway card.
            statuses:
              state === 'short'
                ? { [statusKey('projected_runway_months_from_now', 'as-of', 'base')]: 'estimated' as const }
                : await runStatuses(SAMPLE, { now: '2026-11-30T03:00:00Z', lastSyncedAt: LAST_SYNC }),
          },
        };
  const failedAt = state === 'failed' ? { failedAt: FAILED_AT } : {};
  const age = dataAge(
    run ? { state: 'ready', run, ...failedAt } : { state: 'reading', ...failedAt },
    [LAST_SYNC],
    TIME_ZONE,
    state === 'partial' ? ['Stripe', 'QuickBooks'] : [],
  );
  if (screen === 'welcome')
    return (
      <RunProvider run={SAMPLE} age={age} base={BASE}>
        <PreviewNote />
        <Wake founder="Ada" />
      </RunProvider>
    );
  const Screen = SCREENS[screen as Slug]?.[1] ?? CommandCenter;
  return (
    <RunProvider run={run} age={age} base={BASE}>
      <PreviewNote />
      <DrillProvider>
        <NovaShell
          company="Sample Co"
          founder="there"
          console={
            <Suspense fallback={null}>
              <NovaConsole />
            </Suspense>
          }
        >
          <RunGate broken={state === 'broken'}>
            {state === 'loading' ? (
              <PageLoading />
            ) : (
              <Suspense fallback={null}>
                <Screen />
              </Suspense>
            )}
          </RunGate>
        </NovaShell>
      </DrillProvider>
    </RunProvider>
  );
}
