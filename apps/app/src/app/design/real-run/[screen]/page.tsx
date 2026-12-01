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
import { RowsTable } from '@/components/nova/drill/rows-table';
import { DrillProvider } from '@/components/nova/drill/drill';
import { NovaConsole } from '@/components/nova/console/nova-console';
import { Wake } from '@/components/nova/intro/wake';
import { NovaShell } from '@/components/nova/nova-shell';
import { PageLoading } from '@/components/nova/page-loading';
import { RunGate } from '@/components/nova/run-gate';
import { RunProvider } from '@/components/nova/run-context';
import { emptyFacts } from '@/lib/run/company-run';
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
  rows: ['Rows', RowsTable],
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
      <span className="font-medium">Preview.</span> A made-up company on practice numbers, shown the way a
      real company&apos;s numbers look before its details arrive.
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
  facts: emptyFacts(),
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
 */
const PREVIEW_STATES = ['failed', 'partial', 'broken', 'loading'] as const;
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
  const run = screen === 'still-reading' ? null : SAMPLE;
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
