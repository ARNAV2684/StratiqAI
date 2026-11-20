import type { Metadata } from 'next';
import { CommandCenter } from './command-center';

export const metadata: Metadata = { title: 'Command Center · StratiqAI' };

/** Command Center (S2.2.5): Nova's home, on the latest saved run. */
export default function CommandPage() {
  return <CommandCenter />;
}
