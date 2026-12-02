import type { Metadata } from 'next';
import { AskNova } from './ask-nova';

export const metadata: Metadata = { title: 'Ask Nova · StratiqAI' };

/** Ask Nova (S11.4.1): the full chat page, with the person's earlier chats. */
export default function Page() {
  return <AskNova />;
}
