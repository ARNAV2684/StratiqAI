import type { Metadata } from 'next';
import { Boot } from '@/components/nova/intro/boot';
import { getSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nova, your AI CFO · StratiqAI' };

/** Nova's intro: Boot (S2.2.5), on the latest saved run. */
export default async function Page() {
  const session = await getSession();
  const founder = session?.profile?.full_name?.split(' ')[0] || undefined;
  return <Boot founder={founder} />;
}
