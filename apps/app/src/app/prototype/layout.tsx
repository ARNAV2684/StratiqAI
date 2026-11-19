import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PrototypeProviders } from './_components/providers';

export const metadata: Metadata = {
  title: 'Prototype · StratiqAI',
  description: 'Clickable prototype of StratiqAI V1 on mock practice-company numbers.',
};

/**
 * The clickable prototype (S2.6.1). Every screen under /prototype shows MOCK numbers from
 * ./mock-data.ts. It sits outside the real `(app)` routes and shares nothing with them.
 *
 * The flag: the prototype is on unless NEXT_PUBLIC_PROTOTYPE is "0". It is on by default
 * locally and in CI; set NEXT_PUBLIC_PROTOTYPE=0 in production to switch it off.
 */
export default function PrototypeLayout({ children }: { children: ReactNode }) {
  if (process.env.NEXT_PUBLIC_PROTOTYPE === '0') notFound();
  return <PrototypeProviders>{children}</PrototypeProviders>;
}
