/**
 * S11.3.4, S11.4.5 (chunk J) · The admin console's "Nova review": every draft Nova's number checker blocked,
 * and every thumb founders gave its answers, newest first.
 *
 * Arnav, 2 Dec 2026: "You go with all recommended options and build"; staff see a client's words "Only with
 * break-glass" (30 Nov). So each row shows when, which company, and the summary (the attempt and how many
 * numbers failed; up or down, whether there is a note). The question, the draft, the numbers that failed and
 * the note show only for a company the staff member holds an open break-glass for; otherwise the row says how
 * to open one (on the client's page).
 */
import Link from 'next/link';
import type { BlockedSummary, CheckerFailureRow, FeedbackRow, FeedbackSummary } from '@stratiq/db';
import { a, Badge, formatDate } from '@/components/admin/ui';

export const WORDS_CLOSED = 'Words hidden: open break-glass on the client’s page to read them.';

/** The numbers the checker refused, as it recorded them, each with its reason ("March 2031 (no fact says it)"). */
function failedTexts(failures: CheckerFailureRow['failures']): string[] {
  if (!Array.isArray(failures)) return [];
  return failures.flatMap((f) => {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return [];
    const { text, reason } = f as { text?: unknown; reason?: unknown };
    if (typeof text !== 'string') return [];
    return [typeof reason === 'string' && reason ? `${text} (${reason})` : text];
  });
}

function Closed({ companyId }: { companyId: string }) {
  return (
    <p className={`text-xs ${a.muted}`}>
      {WORDS_CLOSED}{' '}
      <Link href={`/admin/clients/${companyId}`} className={a.link}>
        Open the client
      </Link>
    </p>
  );
}

export function ReviewView({
  blocked,
  feedback,
  blockedWords,
  notes,
}: {
  blocked: BlockedSummary[];
  feedback: FeedbackSummary[];
  /** The words of blocked drafts the caller may read (open break-glass), by row id. */
  blockedWords: Map<string, CheckerFailureRow>;
  /** The notes the caller may read (open break-glass), by row id. */
  notes: Map<string, FeedbackRow>;
}) {
  return (
    <main>
      <h1 className={a.h1}>Nova review</h1>
      <p className={`mt-1 ${a.muted}`}>
        Drafts Nova’s number checker blocked, never shown to a founder, and founders’ thumbs on Nova’s
        answers. A client’s words show only under an open break-glass.
      </p>

      <section className="mt-8" aria-labelledby="blocked-heading">
        <h2 id="blocked-heading" className={a.h2}>
          Blocked drafts
        </h2>
        {blocked.length === 0 ? (
          <p className={`mt-2 ${a.muted}`} data-testid="no-blocked">
            No blocked drafts yet.
          </p>
        ) : (
          <table className="mt-3 w-full border-collapse" data-testid="blocked-table">
            <thead>
              <tr>
                <th className={a.th}>When (UTC)</th>
                <th className={a.th}>Company</th>
                <th className={a.th}>Attempt</th>
                <th className={a.th}>Numbers that failed</th>
                <th className={a.th}>Model · prompt</th>
                <th className={a.th}>Question and draft</th>
              </tr>
            </thead>
            <tbody>
              {blocked.map((b) => {
                const words = b.wordsOpen ? blockedWords.get(b.id) : undefined;
                return (
                  <tr key={b.id}>
                    <td className={a.td}>{formatDate(b.at)}</td>
                    <td className={a.td}>{b.companyName}</td>
                    <td className={a.td}>{b.attempt === 2 ? 'The rewrite too' : 'First draft'}</td>
                    <td className={a.td}>
                      <span className="num">{b.failedCount}</span>
                    </td>
                    <td className={a.td}>
                      {b.model} · {b.promptVersion}
                    </td>
                    <td className={a.td}>
                      {words ? (
                        <div className="space-y-2xs" data-testid="blocked-words">
                          <p>
                            <span className={a.muted}>Asked: </span>
                            {words.question}
                          </p>
                          <p>
                            <span className={a.muted}>Draft: </span>
                            {words.draft}
                          </p>
                          <p>
                            <span className={a.muted}>Failed: </span>
                            {failedTexts(words.failures).join(', ') || '—'}
                          </p>
                        </div>
                      ) : (
                        <Closed companyId={b.companyId} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-10" aria-labelledby="feedback-heading">
        <h2 id="feedback-heading" className={a.h2}>
          Founders’ feedback
        </h2>
        {feedback.length === 0 ? (
          <p className={`mt-2 ${a.muted}`} data-testid="no-feedback">
            No feedback yet.
          </p>
        ) : (
          <table className="mt-3 w-full border-collapse" data-testid="feedback-table">
            <thead>
              <tr>
                <th className={a.th}>When (UTC)</th>
                <th className={a.th}>Company</th>
                <th className={a.th}>Thumb</th>
                <th className={a.th}>Note</th>
              </tr>
            </thead>
            <tbody>
              {feedback.map((f) => {
                const note = f.wordsOpen ? notes.get(f.id)?.note : undefined;
                return (
                  <tr key={f.id}>
                    <td className={a.td}>{formatDate(f.at)}</td>
                    <td className={a.td}>{f.companyName}</td>
                    <td className={a.td}>
                      <Badge tone={f.rating === 'up' ? 'green' : 'amber'}>
                        {f.rating === 'up' ? 'Helped' : 'Didn’t help'}
                      </Badge>
                    </td>
                    <td className={a.td}>
                      {!f.hasNote ? (
                        <span className={a.muted}>No note</span>
                      ) : note ? (
                        <span data-testid="feedback-note">{note}</span>
                      ) : (
                        <Closed companyId={f.companyId} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
