import type { Metadata } from 'next';
import { Connections } from './connections';

export const metadata: Metadata = { title: 'Connections · StratiqAI' };

/** Connections (S2.2.5) on the latest saved run. */
export default function Page() {
  return <Connections />;
}
