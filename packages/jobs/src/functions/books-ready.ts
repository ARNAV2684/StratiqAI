/**
 * S6.2.4 · "Your books are ready": one email to the founder when the first read finishes after they left.
 *
 * - An open "Reading your books" page marks the read finished by itself (`first_sync_status`), so a read
 *   still unmarked two minutes after the numbers are saved has nobody watching.
 * - Marking it finished here is also the lock: only one job can do it, and only once, so no company ever
 *   gets the email twice. Someone who comes back lands on the first look either way.
 * - "Finished" is the page's own rule (`readingView` in the app): every connected source read in full, then
 *   a good engine run saved after that.
 */
import { firstReadSince, getQuickBooksConnection, getStripeConnection } from '@stratiq/db/connectors';
import { supabaseEngineReadSource } from '@stratiq/db/engine-runs';
import type { Db } from '@stratiq/db';
import { createEmailSender, renderEmail, type EmailSender } from '@stratiq/email';
import { inngest } from '../client';
import { serverDbFromEnv } from '../stripe-data/deps';

/** A company's numbers were just worked out. */
export const NUMBERS_READY_EVENT = 'stratiq/numbers.ready';

/** What the page would have needed to see before it opened the first look. */
export interface BooksReadyFacts {
  firstSyncStatus: string;
  firstLookAt: string | null;
  quickbooksStatus: string;
  stripeStatus: string;
  /** When each source's first full read since connecting finished; null when it hasn't, or isn't connected. */
  firstReadAt: { quickbooks: string | null; stripe: string | null };
  goodRunAt: string | null;
}

export interface BooksReadyDeps {
  facts(companyId: string): Promise<BooksReadyFacts | null>;
  /** Marks the first read finished if it still isn't and nobody has looked. True when this call did it. */
  markDone(companyId: string, now: string): Promise<boolean>;
  /** The company's name and its owners' addresses. */
  company(companyId: string): Promise<{ name: string; owners: string[] } | null>;
  sender: EmailSender;
  /** The client app's address, for the email's button. */
  appUrl: string;
}

/** Statuses of a first read nobody has seen finish: under way, or a page that gave up waiting. */
const UNSEEN = ['running', 'failed'] as const;

function finishedUnseen(f: BooksReadyFacts): boolean {
  if (!(UNSEEN as readonly string[]).includes(f.firstSyncStatus) || f.firstLookAt !== null) return false;
  if (f.quickbooksStatus !== 'connected') return false;
  if (f.stripeStatus !== 'connected' && f.stripeStatus !== 'skipped') return false;
  const reads = [f.firstReadAt.quickbooks, ...(f.stripeStatus === 'connected' ? [f.firstReadAt.stripe] : [])];
  const { goodRunAt } = f;
  return goodRunAt !== null && reads.every((at) => at !== null && Date.parse(goodRunAt) >= Date.parse(at));
}

/** True for exactly one caller, once per company: that one sends the email. */
export async function claimBooksReady(
  deps: Pick<BooksReadyDeps, 'facts' | 'markDone'>,
  companyId: string,
  now: string,
): Promise<boolean> {
  const facts = await deps.facts(companyId);
  return facts !== null && finishedUnseen(facts) && (await deps.markDone(companyId, now));
}

export async function sendBooksReady(
  deps: Pick<BooksReadyDeps, 'sender' | 'appUrl'>,
  companyName: string,
  to: string,
): Promise<void> {
  const email = await renderEmail('books-ready', {
    companyName,
    firstLookUrl: `${deps.appUrl}/onboarding`,
  });
  const result = await deps.sender.send({ to, ...email, tag: 'books-ready' });
  if (!result.ok)
    throw new Error(`The "books are ready" email was not sent (${result.error ?? result.adapter}).`);
}

export function supabaseBooksReady(db: Db, env: Record<string, string | undefined>): BooksReadyDeps {
  const fail = (what: string, code: string | undefined): never => {
    throw new Error(`The "books are ready" email could not ${what} (${code ?? 'no code'}).`);
  };
  return {
    async facts(companyId) {
      const { data, error } = await db
        .from('onboarding_progress')
        .select('first_sync_status, first_look_at, quickbooks_status, stripe_status, companies(deleted_at)')
        .eq('company_id', companyId)
        .maybeSingle();
      if (error) fail('read onboarding', error.code);
      if (!data || !data.companies || data.companies.deleted_at !== null) return null;
      const base = {
        firstSyncStatus: data.first_sync_status,
        firstLookAt: data.first_look_at,
        quickbooksStatus: data.quickbooks_status,
        stripeStatus: data.stripe_status,
      };
      // Every company passes here after every run; only one still in onboarding needs the rest.
      if (!(UNSEEN as readonly string[]).includes(base.firstSyncStatus))
        return { ...base, firstReadAt: { quickbooks: null, stripe: null }, goodRunAt: null };
      const [quickbooks, stripe, run] = await Promise.all([
        getQuickBooksConnection(db, companyId),
        getStripeConnection(db, companyId),
        supabaseEngineReadSource(db).latestRun(companyId),
      ]);
      const readAt = async (
        source: 'quickbooks' | 'stripe',
        row: { status: string; connected_at: string | null } | null,
      ) =>
        row?.status === 'connected' && row.connected_at
          ? firstReadSince(db, companyId, source, row.connected_at)
          : null;
      const [qbReadAt, stripeReadAt] = await Promise.all([
        readAt('quickbooks', quickbooks),
        readAt('stripe', stripe),
      ]);
      return {
        ...base,
        firstReadAt: { quickbooks: qbReadAt, stripe: stripeReadAt },
        goodRunAt: run?.createdAt ?? null,
      };
    },
    async markDone(companyId, now) {
      const { data, error } = await db
        .from('onboarding_progress')
        .update({ first_sync_status: 'done', first_sync_finished_at: now })
        .eq('company_id', companyId)
        .in('first_sync_status', [...UNSEEN])
        .is('first_look_at', null)
        .select('company_id');
      if (error) fail('mark the first read finished', error.code);
      return (data ?? []).length > 0;
    },
    async company(companyId) {
      const { data, error } = await db
        .from('companies')
        .select('name, memberships(role, profiles(email))')
        .eq('id', companyId)
        .maybeSingle();
      if (error) fail('read the company', error.code);
      if (!data) return null;
      const owners = data.memberships.flatMap((m) =>
        m.role === 'owner' && m.profiles ? [m.profiles.email] : [],
      );
      return { name: data.name, owners };
    },
    sender: createEmailSender({
      resendApiKey: env.RESEND_API_KEY || undefined,
      mailpitUrl: env.MAILPIT_URL || undefined,
      defaultFrom: env.EMAIL_FROM || 'StratiqAI <hello@stratiqai.local>',
    }),
    appUrl: (env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  };
}

const deps = () => supabaseBooksReady(serverDbFromEnv(), process.env);

export const booksReadyEmail = inngest.createFunction(
  {
    id: 'books-ready-email',
    name: '"Your books are ready": the first read finished and nobody was watching',
    concurrency: { key: 'event.data.companyId', limit: 1 },
    retries: 3,
    triggers: [{ event: NUMBERS_READY_EVENT }],
  },
  async ({ event, step }) => {
    const { companyId } = event.data as { companyId: string };
    await step.sleep('let-an-open-page-see-it', '2m');
    const claimed = await step.run('claim', () =>
      claimBooksReady(deps(), companyId, new Date().toISOString()),
    );
    if (!claimed) return { sent: 0 };
    const company = await step.run('company', () => deps().company(companyId));
    const owners = company?.owners ?? [];
    // One step per owner: a retry never writes twice to someone who already has it.
    for (const [i, to] of owners.entries())
      await step.run(`send-${i + 1}`, () => sendBooksReady(deps(), company!.name, to));
    return { sent: owners.length };
  },
);
