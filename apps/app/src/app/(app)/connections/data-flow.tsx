'use client';
/**
 * How the data flows, as a picture (the redesign, step 6): QuickBooks and Stripe on the left, the saved figures in
 * the middle, Nova on the right, and dashes running along the wires while a source is connected. The counts are
 * the saved run's own; with no run yet there are none.
 */
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Figures, count, useNova } from '@stratiq/ui/nova';
import { clsx } from '@stratiq/ui/nova/kit';
import type { SavedRun } from '@stratiq/mock-run';
import { Smoke } from '@/components/look/smoke';
import { hasRunFacts } from '@/lib/run/company-run';

const NovaOrb = dynamic(() => import('@stratiq/ui/nova/orb'), { ssr: false });

export interface FlowSource {
  /** Connected: the wire runs. */
  on: boolean;
  /** Being read right now: Nova looks busy. */
  moving?: boolean;
  /** The status in a word or two, shown in place of the count when it isn't connected. */
  status?: string;
}

/** What each source gave the saved run, in words; null when the run doesn't say. */
function given(run: SavedRun | null): { quickbooks: string | null; stripe: string | null } {
  const e = run?.facts.evidence;
  if (e)
    return {
      quickbooks: `${count(e.quickbooks_rows)} ledger lines`,
      stripe: `${count(e.stripe_rows)} records`,
    };
  if (run && hasRunFacts(run))
    return {
      quickbooks: `${count(run.facts.reading.ledger_lines)} ledger lines`,
      stripe: `${count(run.facts.reading.invoices_read)} invoices and ${count(run.facts.reading.customers_found)} customers`,
    };
  return { quickbooks: null, stripe: null };
}

type Wire = { key: string; d: string; on: boolean };

export function DataFlow({
  run,
  quickbooks,
  stripe,
  children,
}: {
  run: SavedRun | null;
  quickbooks: FlowSource;
  stripe: FlowSource;
  children?: ReactNode;
}) {
  const novaOn = useNova((s) => s.novaOn);
  const box = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState<{ w: number; h: number; wires: [string, string][] }>();

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const b = el.getBoundingClientRect();
      const at = (end: string) => {
        const r = el.querySelector(`[data-end="${end}"]`)!.getBoundingClientRect();
        return { l: r.left - b.left, r: r.right - b.left, y: r.top - b.top + r.height / 2 };
      };
      const curve = (from: string, to: string) => {
        const [a, z] = [at(from), at(to)];
        const mid = (a.r + z.l) / 2;
        return `M${a.r},${a.y} C${mid},${a.y} ${mid},${z.y} ${z.l},${z.y}`;
      };
      setEnds({
        w: b.width,
        h: b.height,
        wires: [
          ['quickbooks', curve('quickbooks', 'figures')],
          ['stripe', curve('stripe', 'figures')],
          ['nova', curve('figures', 'nova')],
        ],
      });
    };
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [novaOn]);

  const running: Record<string, boolean> = {
    quickbooks: quickbooks.on,
    stripe: stripe.on,
    nova: quickbooks.on || stripe.on,
  };
  const wires: Wire[] = (ends?.wires ?? []).map(([key, d]) => ({ key, d, on: running[key] ?? false }));
  const counts = given(run);

  return (
    <section
      data-nova="flow"
      className="panel deep plasma card"
      style={{ ['--smoke' as string]: 0.32 }}
      aria-labelledby="flow-heading"
    >
      <Smoke />
      <h2 id="flow-heading" className="sr-only">
        How your data flows
      </h2>
      <div className="flow" ref={box}>
        {ends && (
          <svg viewBox={`0 0 ${ends.w} ${ends.h}`} aria-hidden="true">
            {wires.map((w) => (
              <g key={w.key}>
                <path className="wire" d={w.d} />
                {w.on && <path className="run" d={w.d} />}
              </g>
            ))}
          </svg>
        )}
        <div className="flow-from">
          <Node end="quickbooks" name="QuickBooks" source={quickbooks} given={counts.quickbooks} />
          <Node end="stripe" name="Stripe" source={stripe} given={counts.stripe} />
        </div>
        <div className="node mid" data-end="figures">
          {run && <p className="big num">{count(run.results.length)}</p>}
          <h3>{run ? 'saved figures' : 'One set of numbers'}</h3>
          <small>Worked out by fixed formulas. Nova never makes a number up.</small>
        </div>
        <div className={clsx('flow-nova', !novaOn && 'node mid')} data-end={novaOn ? undefined : 'nova'}>
          {novaOn && (
            <div className="flow-orb" data-end="nova" aria-hidden="true">
              <NovaOrb mood={quickbooks.moving || stripe.moving ? 'thinking' : 'idle'} size={190} />
            </div>
          )}
          <h3>Nova explains them</h3>
        </div>
      </div>
      {children}
    </section>
  );
}

function Node({
  end,
  name,
  source,
  given,
}: {
  end: string;
  name: string;
  source: FlowSource;
  given: string | null;
}) {
  return (
    <div className={clsx('node', !source.on && 'off')} data-end={end}>
      <h3>{name}</h3>
      <small>
        {source.on ? <Figures text={given ?? 'Read-only'} /> : (source.status ?? 'Not connected')}
      </small>
    </div>
  );
}
