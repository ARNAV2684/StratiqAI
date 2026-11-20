/**
 * How it works, one moving drawing per step (S2.4; Arnav, 21 Nov 2026: "How it works steps"). Plain SVG in
 * Nova's colours, so they follow Paper and Graphite. Each animates once inside <InView>.
 */
import type { CSSProperties, ReactNode } from 'react';
import { InView } from './in-view';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <InView className="rounded-[14px] border border-rule bg-paper-2 p-md">
      <svg viewBox="0 0 400 220" role="img" aria-label={label} className="h-auto w-full">
        {children}
      </svg>
    </InView>
  );
}

function Box({
  x,
  y,
  w,
  h,
  label,
  sub,
  delay = 0,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  delay?: number;
}) {
  return (
    <g className="dr-in" style={d(delay)}>
      <rect x={x} y={y} width={w} height={h} rx={10} className="fill-paper stroke-rule-2" strokeWidth={1} />
      <text x={x + 14} y={y + (sub ? 24 : h / 2 + 5)} className="fill-ink" fontSize={14} fontWeight={500}>
        {label}
      </text>
      {sub ? (
        <text x={x + 14} y={y + 42} className="fill-muted" fontSize={11}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

/** A small Nova: the orb as a soft blue disc with a ring. */
function Nova({ cx, cy, r = 30, delay = 0 }: { cx: number; cy: number; r?: number; delay?: number }) {
  return (
    <g className="dr-pop" style={d(delay)}>
      <circle cx={cx} cy={cy} r={r + 8} className="fill-nova/15" />
      <circle cx={cx} cy={cy} r={r} className="fill-accent" />
      <circle cx={cx - r / 3} cy={cy - r / 3} r={r / 3} className="fill-nova/70" />
      <ellipse
        cx={cx}
        cy={cy}
        rx={r + 14}
        ry={r / 3}
        className="fill-none stroke-paper-3"
        strokeWidth={3}
        transform={`rotate(-28 ${cx} ${cy})`}
      />
    </g>
  );
}

function Lock({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <g className="dr-pop" style={d(delay)}>
      <rect
        x={x - 22}
        y={y - 12}
        width={44}
        height={30}
        rx={6}
        className="fill-ok-soft stroke-ok"
        strokeWidth={1.5}
      />
      <path
        d={`M${x - 9} ${y - 12} v-7 a9 9 0 0 1 18 0 v7`}
        className="fill-none stroke-ok"
        strokeWidth={2}
      />
      <circle cx={x} cy={y + 3} r={3} className="fill-ok" />
    </g>
  );
}

function Tick({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <g className="dr-pop" style={d(delay)}>
      <circle cx={x} cy={y} r={8} className="fill-ok-soft" />
      <path
        d={`M${x - 4} ${y} l3 3 l5 -6`}
        className="fill-none stroke-ok"
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </g>
  );
}

/** Step 1: QuickBooks and Stripe flow into Nova, through a read-only lock. Nothing flows back. */
export function ConnectDrawing() {
  return (
    <Frame label="QuickBooks and Stripe flow into Nova through a read-only lock. Nothing flows back.">
      <Box x={16} y={36} w={120} h={52} label="QuickBooks" sub="your books" />
      <Box x={16} y={132} w={120} h={52} label="Stripe" sub="your revenue" delay={120} />
      <path d="M136 62 C190 62 190 110 232 110" className="dr-flow fill-none stroke-accent" strokeWidth={2} />
      <path
        d="M136 158 C190 158 190 110 232 110"
        className="dr-flow fill-none stroke-accent"
        strokeWidth={2}
      />
      <Lock x={200} y={110} delay={500} />
      <path d="M232 110 H300" className="dr-flow fill-none stroke-accent" strokeWidth={2} />
      <Nova cx={340} cy={110} delay={300} />
      <text
        x={200}
        y={156}
        textAnchor="middle"
        className="dr-fade fill-ok"
        fontSize={11}
        fontWeight={500}
        style={d(700)}
      >
        read-only
      </text>
      <text x={200} y={206} textAnchor="middle" className="dr-fade fill-muted" fontSize={11} style={d(900)}>
        Nova reads. It never writes back or moves money.
      </text>
    </Frame>
  );
}

/** Step 2: rows → checks → one saved set of numbers. */
export function NumbersDrawing({ figure }: { figure: string }) {
  const rows = [0, 1, 2, 3, 4, 5];
  return (
    <Frame
      label={`Rows from your books are checked one by one, then saved as one set of numbers: ${figure}.`}
    >
      {rows.map((i) => (
        <g key={i} className="dr-in" style={d(i * 80)}>
          <rect
            x={16}
            y={26 + i * 28}
            width={150}
            height={18}
            rx={4}
            className="fill-paper stroke-rule"
            strokeWidth={1}
          />
          <rect
            x={24}
            y={32 + i * 28}
            width={60 + ((i * 37) % 50)}
            height={6}
            rx={3}
            className="fill-rule-2"
          />
          <Tick x={184} y={35 + i * 28} delay={450 + i * 110} />
        </g>
      ))}
      <path
        d="M204 110 H236"
        className="dr-draw fill-none stroke-rule-2"
        strokeWidth={1.5}
        style={{ ...d(1100), '--len': 40 } as CSSProperties}
      />
      <g className="dr-in" style={d(1250)}>
        <rect
          x={242}
          y={58}
          width={142}
          height={104}
          rx={12}
          className="fill-paper stroke-accent"
          strokeWidth={1.5}
        />
        <text x={256} y={84} className="fill-muted" fontSize={11}>
          Saved run · checked
        </text>
        <text
          x={256}
          y={122}
          className="fill-ink"
          fontSize={26}
          fontWeight={500}
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {figure}
        </text>
        <text x={256} y={146} className="fill-muted" fontSize={11}>
          worked out by code
        </text>
      </g>
    </Frame>
  );
}

/** Step 3: a question, then Nova's answer with the rows it checked. */
export function AskDrawing({
  question,
  answer,
  chips,
}: {
  question: string;
  answer: string;
  /** The source chips, from the run (e.g. "QuickBooks · 214 rows"). */
  chips: [string, string];
}) {
  return (
    <Frame label={`You ask "${question}". Nova answers "${answer}" and shows the rows it checked.`}>
      <g className="dr-in">
        <rect x={150} y={18} width={234} height={40} rx={12} className="fill-accent" />
        <text x={166} y={43} className="fill-accent-ink" fontSize={12.5}>
          {question}
        </text>
      </g>
      <Nova cx={34} cy={100} r={14} delay={350} />
      <g className="dr-in" style={d(500)}>
        <rect
          x={60}
          y={74}
          width={324}
          height={70}
          rx={12}
          className="fill-paper stroke-rule-2"
          strokeWidth={1}
        />
        <text x={76} y={100} className="fill-ink" fontSize={12.5}>
          {answer}
        </text>
        <text x={76} y={124} className="fill-muted" fontSize={11}>
          From last night’s saved numbers.
        </text>
      </g>
      <g className="dr-pop" style={d(900)}>
        <rect x={60} y={156} width={128} height={24} rx={6} className="fill-cool-soft" />
        <text x={72} y={172} className="fill-cool" fontSize={11}>
          {chips[0]}
        </text>
      </g>
      <g className="dr-pop" style={d(1050)}>
        <rect x={196} y={156} width={112} height={24} rx={6} className="fill-cool-soft" />
        <text x={208} y={172} className="fill-cool" fontSize={11}>
          {chips[1]}
        </text>
      </g>
    </Frame>
  );
}

/** Step 4: the morning email lands on a phone. */
export function EmailDrawing({ line }: { line: string }) {
  return (
    <Frame label={`At 7:04 in the morning, Nova's email lands: ${line}`}>
      <rect
        x={130}
        y={8}
        width={140}
        height={204}
        rx={22}
        className="fill-device stroke-device-rule"
        strokeWidth={1}
      />
      <rect x={138} y={16} width={124} height={188} rx={16} className="fill-device-screen" />
      <text
        x={200}
        y={62}
        textAnchor="middle"
        className="fill-device-ink"
        fontSize={26}
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        7:04
      </text>
      <g className="dr-drop" style={d(400)}>
        <rect x={144} y={82} width={112} height={74} rx={10} className="fill-device-glass" />
        <circle cx={156} cy={96} r={5} className="fill-nova" />
        <text x={166} y={100} className="fill-device-ink" fontSize={9} fontWeight={500}>
          Nova · your AI CFO
        </text>
        <foreignObject x={150} y={106} width={100} height={48}>
          <p style={{ fontSize: 8.5, lineHeight: 1.3, color: 'var(--color-device-ink)', margin: 0 }}>
            {line}
          </p>
        </foreignObject>
      </g>
      <text x={42} y={110} className="dr-fade fill-muted" fontSize={11} style={d(900)}>
        One email,
      </text>
      <text x={42} y={126} className="dr-fade fill-muted" fontSize={11} style={d(900)}>
        each morning.
      </text>
      <text x={286} y={110} className="dr-fade fill-muted" fontSize={11} style={d(1100)}>
        Only what’s
      </text>
      <text x={286} y={126} className="dr-fade fill-muted" fontSize={11} style={d(1100)}>
        new. Never twice.
      </text>
    </Frame>
  );
}
