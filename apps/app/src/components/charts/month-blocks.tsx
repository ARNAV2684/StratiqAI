'use client';
/**
 * How far each case gets: a row of 24 blocks a case, one a month (the redesign, step 4). A block's colour is its
 * mark (`monthMarks`); pointing at one says what the bank would hold. Nothing here is worked out but a tint.
 */
import type { ReactNode } from 'react';
import { CASE_LABEL, cents, monthLong, monthShort, type Case, type CashPoint } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import { monthMarks } from './month-marks';
import { useTip } from './viz';

export function MonthBlocks({
  rows,
  selected,
  onSelect,
  held,
  dangerCents,
}: {
  rows: { id: Case; path: CashPoint[]; say: ReactNode }[];
  selected: Case;
  onSelect: (c: Case) => void;
  /** The most cash the bank has held: what a fully solid block stands for. */
  held: number;
  dangerCents: number | null | undefined;
}) {
  const [tip, tipNode] = useTip();
  const months = rows[0]?.path ?? [];
  return (
    <div className="heat">
      {rows.map(({ id, path, say }) => {
        const marks = monthMarks(path, dangerCents);
        return (
          <div key={id} className="contents">
            <button
              type="button"
              className="case"
              aria-pressed={selected === id}
              onClick={() => onSelect(id)}
            >
              {CASE_LABEL[id]}
            </button>
            <div className="say">{say}</div>
            <div className={clsx('cells', selected !== id && 'dim')} aria-hidden="true">
              {path.map((p, i) => (
                <i
                  key={p.month}
                  className={marks[i]}
                  style={{ ['--o' as string]: 0.35 + 0.65 * Math.min(1, Math.max(0, p.cents / (held || 1))) }}
                  {...tip.on(
                    <>
                      <b>{monthLong(p.month)}</b>
                      <br />
                      {p.cents <= 0 ? 'The bank account is empty.' : `${cents(p.cents)} in the bank`}
                    </>,
                  )}
                />
              ))}
            </div>
          </div>
        );
      })}
      <div className="scale" aria-hidden="true">
        <span>{monthShort(months[0]?.month)}</span>
        <span>{monthShort(months.at(-1)?.month)}</span>
      </div>
      {tipNode}
    </div>
  );
}
