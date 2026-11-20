/**
 * The trust drawings (S2.4; Arnav, 21 Nov 2026: "Same answer, Nova vs ChatGPT" and "Security"):
 * "Same answer, every time" (S2.7.4; Concourse 02), "Nova is not ChatGPT" (S2.7.5; Fuelfinance,
 * cfo.ai 05), read-only by design and kept apart (Puzzle 03, Nume). Words pass the claims audit (E19).
 */
import type { CSSProperties } from 'react';
import { Check, X } from 'lucide-react';
import { InView } from './in-view';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** One question, three runs, the same figure each time. */
export function SameAnswer({ question, figure }: { question: string; figure: string }) {
  return (
    <InView className="rounded-[14px] border border-rule bg-paper-2 p-lg">
      <p className="label">Asked three times</p>
      <p className="mt-2xs text-lg text-ink">“{question}”</p>
      <ol className="mt-md divide-y divide-rule border-y border-rule">
        {[1, 2, 3].map((run, i) => (
          <li key={run} className="dr-in flex items-center justify-between gap-md py-sm" style={d(i * 450)}>
            <span className="text-sm text-muted">Run {run}</span>
            <span className="flex items-center gap-sm">
              <span className="num text-xl text-ink">{figure}</span>
              <span
                className="dr-pop grid h-6 w-6 place-items-center rounded-full bg-ok-soft"
                style={d(i * 450 + 300)}
              >
                <Check size={14} aria-hidden="true" className="text-ok" />
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="dr-fade mt-md text-sm text-ink-2" style={d(1600)}>
        Worked out by code from your books, saved, then read back. The AI never does the maths, so the answer
        doesn’t change when you ask again.
      </p>
    </InView>
  );
}

const general = [
  'Sees only what you paste in',
  'Does the maths itself, and can get it wrong',
  'Forgets what you decided',
  'Can’t show where a number came from',
];
const nova = [
  'Reads QuickBooks and Stripe every night, read-only',
  'Code does the maths; Nova only explains it',
  'Remembers why you decided, and checks later',
  'Every number opens to its rows',
];

/** Two columns: a general chatbot, and Nova. `novaSays` is Nova's line, from the practice run. */
export function NotChatGpt({ novaSays }: { novaSays: string }) {
  return (
    <InView className="grid gap-md md:grid-cols-2">
      <div className="dr-in rounded-[14px] border border-rule bg-paper-2 p-lg">
        <p className="label">A general AI chatbot</p>
        <div className="mt-sm rounded-card border border-dashed border-rule-2 p-sm text-sm text-ink-2">
          “Your runway is probably around 14 months, assuming your burn stays roughly the same…”
        </div>
        <ul className="mt-md space-y-xs text-sm">
          {general.map((g, i) => (
            <li key={g} className="dr-in flex items-start gap-xs text-ink-2" style={d(300 + i * 120)}>
              <X size={16} aria-hidden="true" className="mt-[2px] shrink-0 text-bad" /> {g}
            </li>
          ))}
        </ul>
      </div>
      <div className="dr-in rounded-[14px] border border-accent/50 bg-paper-2 p-lg" style={d(200)}>
        <p className="label">Nova, your AI CFO</p>
        <div className="mt-sm rounded-card bg-accent-soft p-sm text-sm text-ink">“{novaSays}”</div>
        <ul className="mt-md space-y-xs text-sm">
          {nova.map((n, i) => (
            <li key={n} className="dr-in flex items-start gap-xs text-ink" style={d(500 + i * 120)}>
              <Check size={16} aria-hidden="true" className="mt-[2px] shrink-0 text-ok" /> {n}
            </li>
          ))}
        </ul>
      </div>
    </InView>
  );
}

/** Read-only by design: reading flows in; writing and moving money are blocked. */
export function ReadOnlyDrawing() {
  return (
    <InView className="rounded-[14px] border border-rule bg-paper-2 p-md">
      <svg
        viewBox="0 0 520 200"
        role="img"
        aria-label="Nova reads from QuickBooks and Stripe. Writing to them and moving money are blocked."
        className="h-auto w-full"
      >
        {[
          ['QuickBooks', 40],
          ['Stripe', 120],
        ].map(([name, y], i) => (
          <g key={name} className="dr-in" style={d(i * 120)}>
            <rect
              x={16}
              y={Number(y) - 22}
              width={130}
              height={44}
              rx={10}
              className="fill-paper stroke-rule-2"
            />
            <text x={34} y={Number(y) + 5} className="fill-ink" fontSize={14} fontWeight={500}>
              {name}
            </text>
          </g>
        ))}
        <path d="M146 40 H360" className="dr-flow fill-none stroke-accent" strokeWidth={2} />
        <path d="M146 120 H360" className="dr-flow fill-none stroke-accent" strokeWidth={2} />
        <text
          x={250}
          y={30}
          textAnchor="middle"
          className="dr-fade fill-ok"
          fontSize={12}
          fontWeight={500}
          style={d(400)}
        >
          reads
        </text>
        <g className="dr-in" style={d(300)}>
          <rect
            x={360}
            y={18}
            width={144}
            height={124}
            rx={12}
            className="fill-paper stroke-accent"
            strokeWidth={1.5}
          />
          <text x={432} y={74} textAnchor="middle" className="fill-ink" fontSize={15} fontWeight={500}>
            StratiqAI
          </text>
          <text x={432} y={94} textAnchor="middle" className="fill-muted" fontSize={11}>
            read-only access
          </text>
        </g>
        <g className="dr-pop" style={d(900)}>
          <path d="M360 168 H170" className="fill-none stroke-bad" strokeWidth={1.5} strokeDasharray="5 5" />
          <circle cx={260} cy={168} r={11} className="fill-bad-soft stroke-bad" />
          <path
            d="M255 163 l10 10 M265 163 l-10 10"
            className="stroke-bad"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <text x={290} y={190} className="fill-bad" fontSize={11.5}>
            No writing back. No moving money.
          </text>
        </g>
      </svg>
    </InView>
  );
}

/** Kept apart, and logged: each company in its own sealed space; every change writes a line. */
export function KeptApartDrawing() {
  const log = [
    'Connected QuickBooks',
    'Nightly sync, 1,284 rows',
    'Item marked reviewed',
    'Teammate invited',
  ];
  return (
    <InView className="grid gap-md md:grid-cols-[1.2fr_1fr]">
      <div className="rounded-[14px] border border-rule bg-paper-2 p-md">
        <svg
          viewBox="0 0 360 170"
          role="img"
          aria-label="Each company's data sits in its own sealed space."
          className="h-auto w-full"
        >
          {['Your company', 'Company B', 'Company C'].map((name, i) => (
            <g key={name} className="dr-in" style={d(i * 160)}>
              <rect
                x={12 + i * 118}
                y={24}
                width={100}
                height={118}
                rx={12}
                className={i === 0 ? 'fill-accent-soft stroke-accent' : 'fill-paper stroke-rule-2'}
                strokeWidth={1.5}
              />
              {[0, 1, 2].map((r) => (
                <rect
                  key={r}
                  x={26 + i * 118}
                  y={60 + r * 18}
                  width={72 - r * 14}
                  height={7}
                  rx={3.5}
                  className={i === 0 ? 'fill-accent/40' : 'fill-rule-2'}
                />
              ))}
              <text
                x={62 + i * 118}
                y={48}
                textAnchor="middle"
                className="fill-ink"
                fontSize={11}
                fontWeight={500}
              >
                {name}
              </text>
              <g className="dr-pop" style={d(500 + i * 160)}>
                <rect
                  x={50 + i * 118}
                  y={124}
                  width={24}
                  height={18}
                  rx={4}
                  className="fill-ok-soft stroke-ok"
                />
                <path
                  d={`M${56 + i * 118} 124 v-5 a6 6 0 0 1 12 0 v5`}
                  className="fill-none stroke-ok"
                  strokeWidth={1.6}
                />
              </g>
            </g>
          ))}
          <text
            x={180}
            y={164}
            textAnchor="middle"
            className="dr-fade fill-muted"
            fontSize={11}
            style={d(1000)}
          >
            Kept apart: no company can see another’s data.
          </text>
        </svg>
      </div>
      <div className="rounded-[14px] border border-rule bg-paper-2 p-md">
        <p className="label">Audit log</p>
        <ul className="mt-sm space-y-2xs">
          {log.map((l, i) => (
            <li
              key={l}
              className="dr-in flex items-center justify-between gap-sm border-b border-rule py-2xs text-sm"
              style={d(300 + i * 350)}
            >
              <span className="text-ink-2">{l}</span>
              <span className="num text-xs text-muted">{`06:1${i}`}</span>
            </li>
          ))}
        </ul>
        <p className="mt-sm text-xs text-muted">Every change is written down, with who and when.</p>
      </div>
    </InView>
  );
}
