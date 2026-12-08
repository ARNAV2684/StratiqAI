'use client';
/**
 * The redesign's drawing board (step 4, 8 Dec 2026): a box that measures itself and hands its width and height to
 * the chart inside, and the dark tip that follows the pointer. Charts only draw the saved figures they are given;
 * the sums here are positions on the screen (rule 6).
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from '@stratiq/ui/nova/kit';

export interface Tip {
  show: (content: ReactNode, e: PointerEvent) => void;
  hide: () => void;
  /** The handlers for a shape that shows `content` while pointed at. */
  on: (content: ReactNode) => { onPointerMove: (e: PointerEvent) => void; onPointerLeave: () => void };
}

export interface Board {
  w: number;
  h: number;
  tip: Tip;
}

/** The tip on its own, for shapes that aren't drawn in a `Viz` (the month blocks on Cash Forecast). */
export function useTip(): [Tip, ReactNode] {
  const [at, setAt] = useState<{ content: ReactNode; x: number; y: number } | null>(null);
  const hide = () => setAt(null);
  const show: Tip['show'] = (content, e) => setAt({ content, x: e.clientX, y: e.clientY });
  const tip: Tip = {
    show,
    hide,
    on: (content) => ({ onPointerMove: (e) => show(content, e), onPointerLeave: hide }),
  };
  const node =
    at &&
    createPortal(
      // `tabular`: "Hide numbers" blurs the whole tip.
      <div
        className={clsx('viz-tip tabular', at.y < 120 && 'below')}
        style={{ left: `clamp(140px, ${at.x}px, calc(100vw - 140px))`, top: at.y }}
      >
        {at.content}
      </div>,
      document.body,
    );
  return [tip, node];
}

export function Viz({
  h,
  label,
  className,
  children,
}: {
  /** The least height; the chart grows with its card. */
  h: number;
  /** What a screen reader hears in place of the picture. Left out, the picture is decoration. */
  label?: string;
  className?: string;
  children: (board: Board) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tip, tipNode] = useTip();
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className={clsx('viz', className)}
      style={{ minHeight: h }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {size.w >= 40 && size.h >= 16 && (
        <svg width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true">
          {children({ ...size, tip })}
        </svg>
      )}
      {tipNode}
    </div>
  );
}

export const points = (p: readonly (readonly [number, number])[]): string =>
  p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** A round step for an axis with about four lines up to `top`. */
export function niceStep(top: number): number {
  const raw = Math.max(top, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = raw / pow;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
}
