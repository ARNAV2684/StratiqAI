import type { ReactNode } from 'react';
import { RoomsShell } from '../_components/rooms-shell';

/** The prototype's own shell. It does not use the real `(app)` route group. */
export default function RoomsLayout({ children }: { children: ReactNode }) {
  return <RoomsShell>{children}</RoomsShell>;
}
