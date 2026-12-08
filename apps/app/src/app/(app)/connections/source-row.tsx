import type { ReactNode } from 'react';
import { Figures } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';

/** One source on Connections (the redesign, step 6): its mark, name and status, when it was read, its buttons. */
export function SourceRow({
  mark,
  name,
  reads,
  chip,
  when,
  on,
  line,
  children,
}: {
  mark: string;
  name: string;
  /** What Nova reads from it. */
  reads: string;
  chip: ReactNode;
  when: ReactNode;
  /** Connected: the mark turns blue. */
  on: boolean;
  /** The plain line under the source: what the last sync did, or what went wrong. */
  line?: string | null;
  children?: ReactNode;
}) {
  return (
    <li>
      <span className={clsx('logo', on && 'on')} aria-hidden="true">
        {mark}
      </span>
      <div className="name">
        <span className="flex flex-wrap items-center gap-x-xs gap-y-3xs">
          <h3>{name}</h3>
          {chip}
        </span>
        <small>{reads}</small>
        <small className="src-line" aria-live="polite">
          {line && <Figures text={line} />}
        </small>
      </div>
      <span className="src-when">{when}</span>
      {children && <div className="src-acts">{children}</div>}
    </li>
  );
}
