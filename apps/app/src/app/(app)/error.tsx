'use client';
import { CouldNotLoad } from '@/components/nova/run-gate';

/**
 * S9 piece F (S9.5.1) · When a page breaks while showing its numbers, the menu and top bar stay and the page
 * area shows the friendly "couldn't load" box with "Try again" (Arnav, 1 Dec 2026: "Friendly box, menu
 * stays"). The error itself is reported on the server (`instrumentation.ts`); nothing is shown to the founder.
 */
export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <CouldNotLoad retry={reset} />;
}
