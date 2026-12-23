'use client';
/**
 * Memory (S2.2.5), from Nova's page. Since S12 chunk D it shows a real company's real memories (S12.4.1).
 *
 * Arnav, 4 Dec 2026 (multiple choice), the page's order: "Why, memories, decisions":
 * 1. the "why" first (S12.8.4): why Nova remembers, a link to the track record and to the privacy note
 *    (S12.7.3);
 * 2. "Waiting for your OK": Nova's suggestions for this person, Keep / Edit / No (S12.2.2; "In the chat and
 *    on the page");
 * 3. "What I remember": the kept memories, newest first, with a filter button per kind ("Filter buttons,
 *    like decisions"), each card showing where it came from, with Edit and Forget (S12.4.2, S12.8.1);
 * 4. the decisions history (S10.4.1), moved down from the top (it led the page since 2 Dec 2026);
 * 5. Nova's track record (S12.8.3, chunk E): S8.8.1's cash calls from the latest run, then each saved what-if's
 *    call against what happened since (`./track-record`).
 *
 * Above the memories sits the "Pause memory" switch for the whole company (S12.4.2; Arnav, 4 Dec 2026: "Both",
 * "The whole company"). While paused the memories stay here to read, edit or forget, and no suggestion is
 * waiting.
 *
 * The redesign, step 5 (8 Dec 2026): the suggestions across the top on a dark card; the memories down the left as a
 * line; the track record, the pause switch, what Nova never does and the decisions down the right.
 *
 * The practice tour keeps its made-up memories: nothing on it is saved or changed. Its track record is its saved run's
 * own cash calls (23 Dec 2026), as on a real company.
 */
import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { MemoryCard, PageHeader, useNova, usePageBriefing } from '@stratiq/ui/nova';
import { Smoke } from '@/components/look/smoke';
import { MemoryNoteCard } from '@/components/nova/memory/memory-card';
import { PauseSwitch } from '@/components/nova/memory/pause-switch';
import { REMEMBERED, openSaveToMemory } from '@/components/nova/memory/save-to-memory';
import { useAppHref, useRun } from '@/components/nova/run-context';
import { hasRunFacts } from '@/lib/run/company-run';
import { loadMemories } from '@/lib/memory/client';
import { trackCallsFrom, trackLine } from '@/lib/memory/track-record';
import { KIND_FILTERS, type MemoryView, type PauseView } from '@/lib/memory/view';
import { DecisionsHistory } from './decisions-history';
import { PracticeTrackRecord, TrackRecord } from './track-record';

export const PAGE_TITLE = 'What Nova remembers';
/** S12.8.4: the page leads with why, not with "memory" alone (copy for Arnav's review). */
export const WHY =
  'Nova keeps the why behind your decisions, your plans and how you like answers, so each answer builds on what you’ve already told it. Every memory shows where it came from, and you can edit or forget any of it.';
export const PRIVACY_LINK = 'What Nova remembers, and how you stay in control';
export const TRACK_LINK = 'How often Nova was right';

function WhyHeader({ practice }: { practice: boolean }) {
  const appHref = useAppHref();
  return (
    <>
      <PageHeader title={PAGE_TITLE} sub={WHY} nova="why" />
      <div className="flex flex-wrap items-center gap-x-lg gap-y-xs text-sm">
        <a href="#track-record" className="link">
          {TRACK_LINK}
        </a>
        {!practice && (
          <Link href={appHref('/memory/privacy')} className="link">
            {PRIVACY_LINK}
          </Link>
        )}
      </div>
    </>
  );
}

export function Memory() {
  const run = useRun();
  if (hasRunFacts(run)) return <PracticeMemory />;
  return (
    <div className="stack">
      <WhyHeader practice={false} />
      <Remembered />
    </div>
  );
}

/** The memories at the left, everything about them at the right. */
function Columns({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="row items-start" style={{ ['--c' as string]: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
      {left}
      <div className="stack">{children}</div>
    </div>
  );
}

/** What the privacy note promises (`/memory/privacy`), in three lines. */
const NEVER = [
  ['Change your books', 'QuickBooks and Stripe are read-only.'],
  ['Use a suggestion you haven’t kept', 'What it finds in your chats waits for your OK.'],
  ['Show your memories to anyone else', 'Only the members of your company see them.'],
] as const;

function NeverDoes() {
  return (
    <section className="panel thin card" aria-labelledby="never-heading">
      <h2 id="never-heading">What Nova never does</h2>
      <ul className="lines">
        {NEVER.map(([what, why]) => (
          <li key={what}>
            <span className="name">
              {what}
              <small>{why}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Kind = (typeof KIND_FILTERS)[number]['id'];

interface Lists {
  kept: MemoryView[];
  suggestions: MemoryView[];
  canEdit: boolean;
  paused: boolean;
  pause: PauseView | null;
  loading: boolean;
  failed: boolean;
}

/** S12.4.1, S12.4.2, S12.2.2 · A real company's suggestions and memories. */
function Remembered() {
  const { toast } = useNova();
  const [filter, setFilter] = useState<Kind>('all');
  const [lists, setLists] = useState<Lists>({
    kept: [],
    suggestions: [],
    canEdit: false,
    paused: false,
    pause: null,
    loading: true,
    failed: false,
  });

  const load = useCallback(async () => {
    const [kept, suggestions] = await Promise.all([
      loadMemories({ show: 'kept' }),
      loadMemories({ show: 'suggestions' }),
    ]);
    if (!kept.ok || !suggestions.ok) return setLists((l) => ({ ...l, loading: false, failed: true }));
    setLists({
      kept: kept.memories,
      suggestions: kept.paused ? [] : suggestions.memories,
      canEdit: kept.canEdit,
      paused: kept.paused,
      pause: kept.pause,
      loading: false,
      failed: false,
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    // A memory saved from the dialog, here or in the chat over this page, shows at once.
    const again = () => void load();
    window.addEventListener(REMEMBERED, again);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(REMEMBERED, again);
    };
  }, [load]);

  const shown = filter === 'all' ? lists.kept : lists.kept.filter((m) => m.kind === filter);
  const countOf = (k: Kind) =>
    k === 'all' ? lists.kept.length : lists.kept.filter((m) => m.kind === k).length;

  const changedKept = (id: string) => (now: MemoryView | null, what: string) => {
    setLists((l) => ({
      ...l,
      kept: now ? l.kept.map((m) => (m.id === id ? now : m)) : l.kept.filter((m) => m.id !== id),
    }));
    toast(
      what === 'forgotten' ? 'Forgotten for good.' : 'Saved. Nova uses the new words from now on.',
      'arc',
    );
  };
  const changedSuggestion = (id: string) => (now: MemoryView | null, what: string) => {
    setLists((l) => ({
      ...l,
      suggestions: l.suggestions.filter((m) => m.id !== id),
      kept: now ? [now, ...l.kept] : l.kept,
    }));
    toast(
      what === 'turned_down' ? 'OK. Nova won’t keep that.' : 'Kept. Nova remembers it from now on.',
      'arc',
    );
  };

  const pauseChanged = (now: PauseView) => {
    setLists((l) => ({
      ...l,
      paused: now.paused,
      pause: now,
      suggestions: now.paused ? [] : l.suggestions,
    }));
    toast(
      now.paused
        ? 'Memory paused. Nova keeps nothing new and uses nothing until you turn it back on.'
        : 'Memory is back on.',
      'arc',
    );
    if (!now.paused) void load();
  };

  return (
    <>
      {lists.suggestions.length > 0 && (
        <section
          data-nova="suggestions"
          className="panel deep plasma card"
          aria-labelledby="suggestions-heading"
        >
          <Smoke />
          <h2 id="suggestions-heading">Waiting for your OK</h2>
          <p className="sub">Nova found these in your chats. Nothing here is used until you keep it.</p>
          <ul className="ok-row">
            {lists.suggestions.map((m) => (
              <li key={m.id}>
                <MemoryNoteCard
                  v={m}
                  canEdit={lists.canEdit}
                  suggestion
                  onChanged={changedSuggestion(m.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Columns
        left={
          <section
            data-nova="memories"
            className="panel card"
            aria-labelledby="memories-heading"
            aria-busy={lists.loading}
          >
            <div className="card-h">
              <h2 id="memories-heading">What I remember</h2>
              {/* Arnav, 8 Dec 2026: add anything, without a chat. */}
              {lists.canEdit && !lists.paused && (
                <button type="button" className="btn btn-sm" onClick={() => openSaveToMemory()}>
                  Add a memory
                </button>
              )}
            </div>
            <div role="group" aria-label="Show" className="mt-sm flex flex-wrap gap-xs">
              {KIND_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="pick idea"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                  {!lists.loading && <span className="num opacity-70">{countOf(f.id)}</span>}
                </button>
              ))}
            </div>
            {lists.failed ? (
              <p role="alert" className="pt-sm text-sm text-bad">
                Nova’s memories couldn’t load. Reload the page to try again.
              </p>
            ) : lists.loading ? (
              <p className="pt-sm text-sm text-muted">Reading what Nova remembers…</p>
            ) : shown.length === 0 ? (
              <p className="pt-sm text-sm text-muted">
                {filter === 'all'
                  ? 'Nothing yet. Add one here, press “Save to memory” in a chat, keep one of its suggestions, or save a what-if with a reason on the Decision Lab.'
                  : 'Nothing of this kind yet.'}
              </p>
            ) : (
              <ul className="mem-line">
                {shown.map((m) => (
                  <li key={m.id}>
                    <MemoryNoteCard v={m} canEdit={lists.canEdit} onChanged={changedKept(m.id)} />
                  </li>
                ))}
              </ul>
            )}
            {!lists.loading && !lists.failed && !lists.canEdit && lists.kept.length > 0 && (
              <p className="text-xs text-muted">Viewers can see memories but not change them.</p>
            )}
          </section>
        }
      >
        <div id="track-record" className="scroll-mt-[80px]">
          <TrackRecord />
        </div>
        {!lists.loading && !lists.failed && (
          <PauseSwitch
            paused={lists.paused}
            pause={lists.pause}
            canEdit={lists.canEdit}
            onChanged={pauseChanged}
          />
        )}
        <NeverDoes />
        <DecisionsHistory practice={false} />
      </Columns>
    </>
  );
}

/** The practice tour: its made-up memories, as in the YC demo, and its saved run's track record. Nothing is saved. */
function PracticeMemory() {
  const run = useRun();
  const { toast } = useNova();
  const [hidden, setHidden] = useState<string[]>([]);
  const memories = run.facts.memories.filter((m) => !hidden.includes(m.id));
  // Every call, so the list matches the score beside it.
  const record = trackCallsFrom(run.results, Infinity);
  const score = trackLine(record);

  usePageBriefing('memory', [
    {
      anchor: 'memories',
      text: 'This is what I remember about our decisions: why we made them, what I predicted, and what actually happened.',
    },
    {
      anchor: 'memories',
      text: 'I also keep the context a good CFO would: your goals, your preferences, and patterns, like which customers pay late. You never have to re-explain.',
    },
    ...(score ? [{ anchor: 'track-record', text: score }] : []),
  ]);

  return (
    <div className="stack">
      <WhyHeader practice />
      <Columns
        left={
          <section data-nova="memories" className="panel card" aria-labelledby="memories-heading">
            <h2 id="memories-heading">What I remember</h2>
            <ul className="mem-line">
              {memories.map((m) => (
                <li key={m.id}>
                  <MemoryCard
                    memory={m}
                    onWrong={() => toast('Practice tour: nothing is changed here.', 'warn')}
                    onForget={() => {
                      setHidden((h) => [...h, m.id]);
                      toast('Practice tour: hidden for this visit only.', 'arc');
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        }
      >
        <div id="track-record" className="scroll-mt-[80px]">
          <PracticeTrackRecord record={record} />
        </div>
        <NeverDoes />
        <DecisionsHistory practice />
      </Columns>
    </div>
  );
}
