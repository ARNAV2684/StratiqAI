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
import { NovaConsole } from '@/components/nova/console/nova-console';
import { Wake } from '@/components/nova/intro/wake';
import { NovaShell } from '@/components/nova/nova-shell';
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
  'still-reading': ['Still reading', CommandCenter],
  welcome: ['Welcome', CommandCenter],
} as const;

type Slug = keyof typeof SCREENS;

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
  return Object.keys(SCREENS).map((screen) => ({ screen }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ screen: string }>;
}): Promise<Metadata> {
  const { screen } = await params;
  const s = SCREENS[screen as Slug];
  return { title: s ? `${s[0]} · real-run preview · StratiqAI` : 'StratiqAI' };
}

/**
 * S9 chunk A's states, with no sign-in, for Arnav to direct: every app page on a real company's run
 * (`/design/real-run/<page>`: "Not ready yet" where the run has no facts), and the screen a company sees
 * before its first run (`/design/real-run/still-reading`), and its short welcome after the first sign-in
 * (`/design/real-run/welcome`). Made-up company, practice result rows.
 */
export default async function RealRunPreview({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  const s = SCREENS[screen as Slug];
  if (!s) notFound();
  const run = screen === 'still-reading' ? null : SAMPLE;
  const age = dataAge(run ? { state: 'ready', run } : { state: 'reading' }, [LAST_SYNC], TIME_ZONE);
  if (screen === 'welcome')
    return (
      <RunProvider run={SAMPLE} age={age} base={BASE}>
        <Wake founder="Ada" />
      </RunProvider>
    );
  const Screen = s[1];
  return (
    <RunProvider run={run} age={age} base={BASE}>
      <NovaShell
        company="Sample Co"
        founder="there"
        console={
          <Suspense fallback={null}>
            <NovaConsole />
          </Suspense>
        }
      >
        <RunGate>
          <Screen />
        </RunGate>
      </NovaShell>
    </RunProvider>
  );
}
