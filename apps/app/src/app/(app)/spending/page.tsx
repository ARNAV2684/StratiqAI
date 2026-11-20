import type { Metadata } from 'next';
import { Spending } from './spending';

export const metadata: Metadata = { title: 'Spending · StratiqAI' };

/** Spending (S2.2.5) on the latest saved run. */
export default function Page() {
  return <Spending />;
}
