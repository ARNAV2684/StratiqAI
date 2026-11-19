'use client';

import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { Num } from './privacy';
import { AI_CFO_NAME } from './brand';
import { cx } from './cx';

export interface MathsLine {
  /** "Cash Burn" */
  label: string;
  /** The finished figure: "$54,900". */
  value: string;
  /** "−", "+", "÷", "=" shown before the line. */
  operator?: string;
}

export interface ExplainProps {
  /** The technical name: "Net Cash Burn". */
  term: string;
  /** The plain-English line. It always comes first. */
  plain: string;
  /** The formula in words: "Cash Burn minus Cash Revenue". */
  formula?: string;
  /** The formula with this period's figures. Finished values from the engine run. */
  maths?: MathsLine[];
  /** Extra notes under the maths, e.g. which run and which rules version. */
  note?: ReactNode;
  /** Opens the AI CFO pre-filled with this number and run (S9.4.2). */
  onAsk?: () => void;
  /** Start with the maths open. */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * The "Explain" pattern (S2.4.6): plain English first, the technical term second,
 * the maths on request, and a way to ask the AI CFO about this number.
 */
export function Explain({
  term,
  plain,
  formula,
  maths,
  note,
  onAsk,
  defaultOpen = false,
  className,
}: ExplainProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const hasMaths = Boolean(formula || (maths && maths.length > 0));
  return (
    <div className={cx('sq-explain', className)}>
      <p className="sq-explain__plain">{plain}</p>
      <p className="sq-explain__term">
        The technical name: <strong>{term}</strong>
      </p>
      <div className="sq-explain__actions">
        {hasMaths ? (
          <button
            type="button"
            className="sq-link-button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
            {open ? 'Hide the maths' : 'Show the maths'}
          </button>
        ) : null}
        {onAsk ? (
          <button type="button" className="sq-link-button" onClick={onAsk}>
            <Icon name="ask" size={14} />
            Ask about this
            <span className="sq-sr-only">
              : ask the {AI_CFO_NAME} about {term}
            </span>
          </button>
        ) : null}
      </div>
      {hasMaths ? (
        <div id={panelId} className="sq-explain__maths" hidden={!open}>
          {formula ? <p className="sq-explain__formula">{formula}</p> : null}
          {maths && maths.length > 0 ? (
            <table className="sq-explain__table">
              <caption className="sq-sr-only">How {term} is worked out</caption>
              <tbody>
                {maths.map((line, i) => (
                  <tr key={`${line.label}-${i}`} data-total={line.operator === '=' ? '' : undefined}>
                    <td className="sq-explain__op" aria-hidden={line.operator ? undefined : true}>
                      {line.operator ?? ''}
                    </td>
                    <th scope="row">{line.label}</th>
                    <td className="sq-table__num">
                      <Num>{line.value}</Num>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {note ? <p className="sq-field__hint">{note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
