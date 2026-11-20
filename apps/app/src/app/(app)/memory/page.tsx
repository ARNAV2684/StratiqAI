import type { Metadata } from 'next';
import { Memory } from './memory';

export const metadata: Metadata = { title: 'Memory · StratiqAI' };

/** Memory (S2.2.5) on the latest saved run. */
export default function Page() {
  return <Memory />;
}
