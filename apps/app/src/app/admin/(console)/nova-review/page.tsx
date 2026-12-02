import { reviewReads, reviewSummary, type CheckerFailureRow, type FeedbackRow } from '@stratiq/db';
import { requireStaff } from '@/lib/auth/session';
import { requestContext } from '@/lib/request-context';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { ReviewView } from './review-view';

export const dynamic = 'force-dynamic';

/**
 * Nova review (S11.3.4, S11.4.5): admin and support staff only (sales staff are sent back to the overview).
 * The lists come from the database's summary functions, which hold no words. They are the server's key only
 * (the 20 Nov advisor rule), so they are called here, after `requireStaff`, with the staff member's own id
 * from that session. A company's words are read with the staff member's own client, so the tables' policies
 * decide: only where they hold an open break-glass for it.
 */
export default async function NovaReviewPage() {
  const session = await requireStaff(['admin', 'support']);
  const staffUserId = session.user.id;
  const summary = reviewSummary(createAdminClient({ userId: staffUserId, context: await requestContext() }));
  const [blocked, feedback] = await Promise.all([
    summary.blocked(staffUserId),
    summary.feedback(staffUserId),
  ]);

  const reads = reviewReads(await createClient());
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
