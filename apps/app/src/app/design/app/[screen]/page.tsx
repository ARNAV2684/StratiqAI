import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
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
import { STRIPE_SAMPLE_STATES, stripeSampleView } from '@/lib/stripe-data/samples';
import type { StripeState } from '@/lib/stripe-data/status';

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
 * `?stripe=<state>` to show one state of the live Stripe row on made-up facts (S6.5.3).
 */
export default async function PracticeScreen({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<{ stripe?: string }>;
}) {
  const { screen } = await params;
  const s = SCREENS[screen as Slug];
  if (!s) notFound();
  const { stripe } = await searchParams;
  if (screen === 'connections' && STRIPE_SAMPLE_STATES.includes(stripe as StripeState))
    return (
      <Connections
        stripe={{
          view: stripeSampleView(stripe as StripeState),
          timeZone: 'America/Los_Angeles',
          canManage: true,
          demo: true,
        }}
      />
    );
  const Screen = s[1];
  return <Screen />;
}
