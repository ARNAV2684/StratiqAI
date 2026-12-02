import { reviewReads, type CheckerFailureRow, type FeedbackRow } from '@stratiq/db';
import { requireStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ReviewView } from './review-view';

export const dynamic = 'force-dynamic';

/**
 * Nova review (S11.3.4, S11.4.5): admin and support staff only (sales staff are sent back to the overview).
 * The lists come from the database's summary functions, which hold no words; a company's words are read only
 * where the staff member holds an open break-glass for it (the tables' own policies decide).
 */
export default async function NovaReviewPage() {
  await requireStaff(['admin', 'support']);
  const reads = reviewReads(await createClient());
  const [blocked, feedback] = await Promise.all([reads.blockedSummary(), reads.feedbackSummary()]);

  const open = [...new Set([...blocked, ...feedback].filter((r) => r.wordsOpen).map((r) => r.companyId))];
  const [words, notes] = await Promise.all([
    Promise.all(open.map((c) => reads.blockedWords(c))),
    Promise.all(open.map((c) => reads.feedbackNotes(c))),
  ]);
  return (
    <ReviewView
      blocked={blocked}
      feedback={feedback}
      blockedWords={new Map(words.flat().map((w: CheckerFailureRow) => [w.id, w]))}
      notes={new Map(notes.flat().map((n: FeedbackRow) => [n.id, n]))}
    />
  );
}
