import type { Metadata } from 'next';
import { Revenue } from './revenue';

export const metadata: Metadata = { title: 'Revenue · StratiqAI' };

/** Revenue (S2.2.5) on the latest saved run. */
export default function Page() {
  return <Revenue />;
}
