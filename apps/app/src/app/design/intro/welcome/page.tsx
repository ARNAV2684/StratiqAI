import type { Metadata } from 'next';
import { Wake } from '@/components/nova/intro/wake';

export const metadata: Metadata = { title: 'Wake · practice tour · StratiqAI' };

/** Nova's intro, Wake, on the practice run, with no sign-in (S2.2.5). */
export default function Page() {
  return <Wake bootHref="/design/intro/boot" />;
}
