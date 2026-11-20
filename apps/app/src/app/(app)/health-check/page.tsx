import type { Metadata } from 'next';
import { HealthCheck } from './health-check';

export const metadata: Metadata = { title: 'Health Check · StratiqAI' };

/** Health Check (S2.2.5) on the latest saved run. */
export default function Page() {
  return <HealthCheck />;
}
