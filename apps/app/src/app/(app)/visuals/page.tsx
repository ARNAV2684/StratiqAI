import type { Metadata } from 'next';
import { VisualLab } from './visual-lab';

export const metadata: Metadata = { title: 'Visual Lab · StratiqAI' };

/** The Visual Lab (the redesign, step 8) on the latest saved run. */
export default function Page() {
  return <VisualLab />;
}
