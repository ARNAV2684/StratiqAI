import type { Metadata } from 'next';
import { BoardReport } from './board-report';

export const metadata: Metadata = { title: 'Board Report · StratiqAI' };

/** Board Report (S2.2.5) on the latest saved run. */
export default function Page() {
  return <BoardReport />;
}
