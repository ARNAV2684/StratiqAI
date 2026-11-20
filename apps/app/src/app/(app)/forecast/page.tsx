import type { Metadata } from 'next';
import { CashForecast } from './cash-forecast';

export const metadata: Metadata = { title: 'Cash Forecast · StratiqAI' };

/** Cash Forecast (S2.2.5, S2.8.6): 24 months, monthly, on the latest saved run. */
export default function ForecastPage() {
  return <CashForecast />;
}
