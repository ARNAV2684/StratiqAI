/** One driver's change against the month before (rules.md section 7). */
import { compareIds } from './ledger';

export interface DriverChange {
  id: string;
  name: string;
  previous: number;
  current: number;
  /** current − previous. */
  change: number;
  sources: string[];
}

/** Every figure that changed between two months, largest change by size first, ties by ID (section 7). A missing figure is zero. */
export function driverChanges(
  previous: readonly { id: string; name: string; value: number; sources: string[] }[],
  current: readonly { id: string; name: string; value: number; sources: string[] }[],
): DriverChange[] {
  const before = new Map(previous.map((p) => [p.id, p]));
  const now = new Map(current.map((p) => [p.id, p]));
  const out: DriverChange[] = [];
  for (const id of new Set([...before.keys(), ...now.keys()])) {
    const a = before.get(id);
    const b = now.get(id);
    const change = (b?.value ?? 0) - (a?.value ?? 0);
    if (change === 0) continue;
    out.push({
      id,
      name: (b ?? a)!.name,
      previous: a?.value ?? 0,
      current: b?.value ?? 0,
      change,
      sources: [...(a?.sources ?? []), ...(b?.sources ?? [])],
    });
  }
  return out.sort((x, y) => Math.abs(y.change) - Math.abs(x.change) || compareIds(x.id, y.id));
}
