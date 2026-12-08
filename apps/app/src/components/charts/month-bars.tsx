/** Six small bars, one a month, with the month's letter under each; the newest in blue. Decoration: no figures. */
import { monthShort } from '@stratiq/ui/nova';

export function MonthBars({ months }: { months: { month: string; cents: number | null }[] }) {
  const most = Math.max(...months.map((m) => m.cents ?? 0), 1);
  return (
    <div aria-hidden="true" className="flex flex-1 flex-col">
      <div className="bars">
        {months.map((m) => (
          <i key={m.month} style={{ height: `${(Math.max(0, m.cents ?? 0) / most) * 100}%` }} />
        ))}
      </div>
      <div className="bar-letters">
        {months.map((m) => (
          <span key={m.month}>{monthShort(m.month)[0]}</span>
        ))}
      </div>
    </div>
  );
}
