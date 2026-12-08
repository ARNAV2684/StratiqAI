'use client';
/**
 * Polish item 11: the Key insights section on Command Center (the top three) and each page's own insights.
 * Each card: a status chip, what it's about and its one figure, what happened, "Why this matters", the
 * next step with its link, and "Ask Nova" (the question written into the chat, not sent: S9.4.2). The
 * words come from `lib/insights/key-insights.ts`; this file only lays them out.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, MessageCircle, Zap } from '@stratiq/ui/nova/kit';
import { Figures, StatusChip, type Tone } from '@stratiq/ui/nova';
import { prefillNova } from '@/lib/nova/prefill';
import { STATUS_WORDS, type InsightStatus, type KeyInsight } from '@/lib/insights/key-insights';
import { useAppHref, useRun } from '../run-context';
import { useViewHref } from '../shell/view-href';

const TONE: Record<InsightStatus, Tone> = { act: 'risk', watch: 'warn', healthy: 'gain', steady: 'mute' };

export function KeyInsightCard({ insight }: { insight: KeyInsight }) {
  const run = useRun();
  const href = useViewHref();
  const appHref = useAppHref();
  // Review fix 9 (6 Dec 2026): on the page the link opens, it goes to the part of the page that answers it.
  const here = usePathname() === appHref(insight.href) && insight.onPage;
  return (
    <article data-nova={`key-insight-${insight.id}`} className="flex flex-col p-lg">
      <div className="flex flex-wrap items-start justify-between gap-xs">
        <h3 className="text-base text-ink-2">{insight.title}</h3>
        <StatusChip tone={TONE[insight.status]}>{insight.chip ?? STATUS_WORDS[insight.status]}</StatusChip>
      </div>
      <p className="num mt-xs text-2xl text-ink">{insight.headline}</p>
      <p className="mt-sm text-sm leading-relaxed text-ink">
        <Figures text={insight.what} />
      </p>
      <div className="mt-md rounded-card bg-paper-3 p-md">
        <p className="label">Why this matters</p>
        <p className="mt-3xs text-sm leading-relaxed text-ink-2">
          <Figures text={insight.why} />
        </p>
      </div>
      <p className="mt-md flex gap-xs text-sm leading-relaxed text-ink">
        <Zap size={16} className="mt-[3px] shrink-0 text-ink-2" aria-hidden="true" />
        <span>
          <strong>Next step:</strong> <Figures text={insight.next} />
        </span>
      </p>
      <div className="mt-auto flex flex-wrap gap-xs pt-md">
        {here ? (
          <a href={`#${here.anchor}`} className="btn btn-sm">
            {here.label} <ArrowRight size={14} aria-hidden="true" />
          </a>
        ) : (
          <Link href={href(insight.href)} className="btn btn-sm">
            {insight.hrefLabel} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            prefillNova({ question: insight.question, about: { run_id: run.meta.run_id, ...insight.about } })
          }
        >
          <MessageCircle size={14} aria-hidden="true" /> Ask Nova
        </button>
      </div>
    </article>
  );
}

/** A titled row of insight cards; nothing at all when there are none. */
export function InsightsSection({
  title,
  sub,
  insights,
  nova,
}: {
  title: string;
  sub: string;
  insights: KeyInsight[];
  nova: string;
}) {
  if (insights.length === 0) return null;
  return (
    <section data-nova={nova} className="mt-2xl">
      <h2 className="text-2xl">{title}</h2>
      <p className="mb-md mt-3xs text-sm text-muted">{sub}</p>
      <div
        className={
          insights.length >= 3
            ? 'panels lg:grid-cols-2 xl:grid-cols-3'
            : insights.length === 2
              ? 'panels lg:grid-cols-2'
              : 'panels'
        }
      >
        {insights.map((i) => (
          <KeyInsightCard key={i.id} insight={i} />
        ))}
      </div>
    </section>
  );
}
