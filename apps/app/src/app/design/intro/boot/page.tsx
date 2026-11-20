import type { Metadata } from 'next';
import { Boot } from '@/components/nova/intro/boot';

export const metadata: Metadata = { title: 'Boot · practice tour · StratiqAI' };

/** Nova's intro, Boot, on the practice run, with no sign-in (S2.2.5). */
export default function Page() {
  return <Boot />;
}
