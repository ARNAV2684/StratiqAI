import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CommandCenter } from '../../../(app)/command/command-center';
import { AskNova } from '../../../(app)/ask/ask-nova';
import { DecisionLab } from '../../../(app)/lab/decision-lab';
import { HealthCheck } from '../../../(app)/health-check/health-check';
import { CashForecast } from '../../../(app)/forecast/cash-forecast';
import { Revenue } from '../../../(app)/revenue/revenue';
import { Spending } from '../../../(app)/spending/spending';
import { Alerts } from '../../../(app)/alerts/alerts';
import { Memory } from '../../../(app)/memory/memory';
import { Connections } from '../../../(app)/connections/connections';
import { BoardReport } from '../../../(app)/report/board-report';
import { PracticeSettings, Settings } from '../../../(app)/settings/settings';
import { TeamView } from '../../../(app)/settings/team/team-view';
import { RowsTable } from '@/components/nova/drill/rows-table';
import {
  QUICKBOOKS_SAMPLE_EXTRAS,
  QUICKBOOKS_SAMPLE_STATES,
  quickBooksSampleView,
} from '@/lib/quickbooks/samples';
import type { QuickBooksState } from '@/lib/quickbooks/status';
import { STRIPE_SAMPLE_STATES, stripeSampleView } from '@/lib/stripe-data/samples';
import type { StripeState } from '@/lib/stripe-data/status';

const SCREENS = {
  command: ['Command Center', CommandCenter],
  ask: ['Ask Nova', AskNova],
  lab: ['Decision Lab', DecisionLab],
  'health-check': ['Health Check', HealthCheck],
  forecast: ['Cash Forecast', CashForecast],
  revenue: ['Revenue', Revenue],
  spending: ['Spending', Spending],
  alerts: ['Alerts', Alerts],
  memory: ['Memory', Memory],
  connections: ['Connections', Connections],
  report: ['Board Report', BoardReport],
  // S9.5.1 (3 Dec 2026): the menu's Settings opened "page not found" here.
  settings: ['Settings', PracticeSettings],
  rows: ['Rows', RowsTable],
} as const;

type Slug = keyof typeof SCREENS;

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
  return { title: s ? `${s[0]} · practice tour · StratiqAI` : 'StratiqAI' };
}

/**
 * One app screen on the practice run, inside the practice tour. Connections also takes
 * `?stripe=<state>` and `?quickbooks=<state>` to show one state of the live rows on made-up facts
 * (S6.5.3, S7.6.1); with `?quickbooks`, the Stripe row shows as connected. Settings takes `?team=owner` or
 * `?team=viewer` to show a made-up team as that person sees it (the redesign, step 6), or `?team=advisor` as
 * the company's Advisor (CFO) sees it (security sprint SEC2.E).
 */
export default async function PracticeScreen({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<{ stripe?: string; quickbooks?: string; team?: string }>;
}) {
  const { screen } = await params;
  const s = SCREENS[screen as Slug];
  if (!s) notFound();
  const { stripe, quickbooks, team } = await searchParams;
  const stripeState = STRIPE_SAMPLE_STATES.includes(stripe as StripeState) ? (stripe as StripeState) : null;
  const qbStates: readonly string[] = [...QUICKBOOKS_SAMPLE_STATES, ...QUICKBOOKS_SAMPLE_EXTRAS];
  const qbState =
    quickbooks && qbStates.includes(quickbooks) ? (quickbooks as QuickBooksState | 'mismatch') : null;
  if (screen === 'connections' && stripeState)
    return (
      <Connections
        stripe={{
          view: stripeSampleView(stripeState),
          timeZone: 'America/Los_Angeles',
          canManage: true,
          demo: true,
        }}
      />
    );
  if (screen === 'connections' && qbState)
    return (
      <Connections
        stripe={{
          view: stripeSampleView('connected'),
          timeZone: 'America/Los_Angeles',
          canManage: true,
          demo: true,
        }}
        quickbooks={{
          view: quickBooksSampleView(qbState),
          timeZone: 'America/Los_Angeles',
          canManage: true,
          demo: true,
        }}
      />
    );
  if (screen === 'settings' && (team === 'owner' || team === 'viewer' || team === 'advisor'))
    return (
      <Settings
        team={
          <TeamView
            company="Fernhollow Software, Inc."
            canInvite={team !== 'viewer'}
            myRole={team}
            members={[
              { id: '1', name: 'Sam Rivera', email: 'sam@example.com', role: 'Owner', you: team === 'owner' },
              {
                id: '4',
                name: 'Casey Lin',
                email: 'casey@example-cfo.com',
                role: 'Advisor (CFO)',
                advisor: true,
                you: team === 'advisor',
              },
              { id: '2', name: null, email: 'jo@example.com', role: 'Viewer', you: team === 'viewer' },
            ]}
            invites={[
              { id: '3', email: 'kit@example.com', role: 'Member' },
              {
                id: '5',
                email: 'morgan@example-cfo.com',
                role: 'Advisor (CFO)',
                canCancel: team === 'owner',
                shareLink: 'https://app.example.com/accept-invites',
              },
            ]}
          />
        }
      />
    );
  const Screen = s[1];
  return (
    <Suspense fallback={null}>
      <Screen />
    </Suspense>
  );
}
