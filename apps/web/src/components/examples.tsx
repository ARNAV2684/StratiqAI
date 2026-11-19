import type { ReactNode } from 'react';

/**
 * Small, simplified panels that show what the product looks like. They are HTML, not screenshots,
 * and every one is marked "Example": the numbers are made up for illustration.
 * The shapes match the app: a metric card, an Action required list, a short conversation.
 */

export function ExamplePanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="card p-4 sm:p-5" aria-label={`Example: ${label}`}>
      <figcaption className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{label}</span>
        <span className="tag tag-example">Example</span>
      </figcaption>
      <div className="space-y-3">{children}</div>
    </figure>
  );
}

export function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-card border border-line bg-page p-4">
      <p className="muted text-sm">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="muted mt-1 text-sm">{note}</p>
    </div>
  );
}

type Level = 'High' | 'Medium' | 'Low';
const levelClass: Record<Level, string> = { High: 'tag-high', Medium: 'tag-medium', Low: 'tag-low' };

export function ActionList({ items }: { items: readonly { level: Level; text: string }[] }) {
  return (
    <ul className="divide-y divide-line rounded-card border border-line bg-page">
      {items.map((item) => (
        <li key={item.text} className="flex items-start gap-3 p-3 text-[0.9375rem]">
          <span className={`tag ${levelClass[item.level]} mt-0.5`}>{item.level}</span>
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Conversation({
  question,
  answer,
  remembered,
}: {
  question: string;
  answer: string;
  remembered?: string;
}) {
  return (
    <div className="space-y-2 text-[0.9375rem]">
      <p className="ml-auto w-fit max-w-[85%] rounded-card bg-accent px-3 py-2 text-on-accent">
        <span className="sr-only">You ask: </span>
        {question}
      </p>
      <p className="w-fit max-w-[92%] rounded-card border border-line bg-page px-3 py-2">
        <span className="sr-only">AI CFO answers: </span>
        {answer}
      </p>
      {remembered ? (
        <p className="muted border-l-2 border-line pl-3 text-sm">
          <span className="font-semibold text-ink">Remembered: </span>
          {remembered}
        </p>
      ) : null}
    </div>
  );
}
