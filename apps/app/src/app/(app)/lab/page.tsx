import type { Metadata } from 'next';
import { DecisionLab } from './decision-lab';

export const metadata: Metadata = { title: 'Decision Lab · StratiqAI' };

/** Decision Lab (S2.2.5, S2.6.15, S2.6.22, S2.8.2) on the latest saved run. */
export default function LabPage() {
  return <DecisionLab />;
}
