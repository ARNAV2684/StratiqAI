import type { Metadata } from 'next';
import { Alerts } from './alerts';

export const metadata: Metadata = { title: 'Alerts · StratiqAI' };

/** Alerts (S2.2.5) on the latest saved run. */
export default function Page() {
  return <Alerts />;
}
