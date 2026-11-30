import Link from 'next/link';
import { budgetMonth, DEFAULT_NOVA_LIMITS } from '@stratiq/ai';
import { listCompanyMembers, roleAtLeast } from '@stratiq/db';
import { novaUsageReads } from '@stratiq/db/conversations';
import { card, link, muted, td, th } from '@/components/styles';
import { requireOnboardedMember } from '@/lib/auth/session';
import { formatMicroUsd, summarizeNovaUsage } from '@/lib/nova-usage/summary';
import { createClient } from '@/lib/supabase/server';

/**
 * Settings → Nova usage (parked: built at Anshuman's request, 30 Nov 2026; not in the plan yet, so its look
 * waits on Arnav's direction, ADR-0036). This month's questions to Nova, what they cost against the
 * company's $20 monthly AI allowance, and how the answers did. An owner or admin sees the whole company;
 * anyone else sees their own questions (the tables' policies decide, migration `nova_conversations`).
 */
export default async function NovaUsagePage() {
  const session = await requireOnboardedMember();
  const supabase = await createClient();
  const companyId = session.membership.company_id;
  const wholeCompany = roleAtLeast(session.membership.role, 'admin');
  const now = new Date();
  const month = budgetMonth(now);

  const reads = novaUsageReads(supabase);
  const [questions, members] = await Promise.all([
    reads.questions(companyId, month.from, month.to),
    wholeCompany ? listCompanyMembers(supabase, companyId) : Promise.resolve([]),
  ]);
  const answers = await reads.answers(
    companyId,
    questions.flatMap((q) => (q.messageId ? [q.messageId] : [])),
  );
  const s = summarizeNovaUsage({
    questions,
    answers,
    monthFrom: month.from,
    monthTo: month.to,
    now,
    budgetMicroUsd: DEFAULT_NOVA_LIMITS.monthlyBudgetMicroUsd,
  });

  const monthName = new Date(month.from).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const nameOf = (userId: string) => {
    if (userId === session.user.id) return 'You';
    const m = members.find((x) => x.user_id === userId);
    return m ? m.full_name || m.email : 'A former teammate';
  };
  const maxDay = Math.max(1, ...s.days.map((d) => d.questions));
  const spentPct = Math.min(100, Math.round(s.spentShare * 100));
  const meterTone = s.spentShare >= 0.9 ? 'bg-bad' : s.spentShare >= 0.7 ? 'bg-warn' : 'bg-accent';
  const sureTotal = s.sure.high + s.sure.medium + s.sure.low;

  return (
    <main className="max-w-4xl p-8">
      <p className="text-sm">
        <Link href="/settings" className={link}>
          Settings
        </Link>{' '}
        / Nova usage
      </p>
      <h1 className="mt-1 text-2xl font-semibold">Nova usage</h1>
      <p className={`mt-1 ${muted}`}>
        {wholeCompany
          ? `Questions everyone at ${session.membership.company.name} asked Nova in ${monthName}, and what they cost.`
          : `The questions you asked Nova in ${monthName}. Owners and admins see the whole company.`}
      </p>

      <section className={`mt-6 ${card}`} aria-labelledby="allowance-heading">
        <h2 id="allowance-heading" className="font-semibold">
          This month&apos;s AI allowance
        </h2>
        <p className="mt-2 text-2xl font-semibold" data-figure="spent">
          {formatMicroUsd(s.spentMicroUsd)}{' '}
          <span className={`text-base font-normal ${muted}`}>of {formatMicroUsd(s.budgetMicroUsd)}</span>
        </p>
        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-rule"
          role="meter"
          aria-label="Share of this month's AI allowance used"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={spentPct}
        >
          <div className={`h-full ${meterTone}`} style={{ width: `${spentPct}%` }} />
        </div>
        <p className={`mt-2 text-sm ${muted}`}>
          {wholeCompany
            ? 'When the allowance runs out, Nova stops answering until the 1st of next month.'
            : 'This counts only your questions. The allowance is shared by the whole company.'}
        </p>
      </section>

      <dl className="mt-6 grid gap-4 sm:grid-cols-4">
        <div className={card}>
          <dt className={`text-sm ${muted}`}>Questions</dt>
          <dd className="mt-1 text-2xl font-semibold" data-figure="questions">
            {s.questions}
          </dd>
        </div>
        <div className={card}>
          <dt className={`text-sm ${muted}`}>Passed the number check first time</dt>
          <dd className="mt-1 text-2xl font-semibold" data-figure="checked">
            {s.checkedFirstTime === null ? '—' : `${Math.round(s.checkedFirstTime * 100)}%`}
          </dd>
        </div>
        <div className={card}>
          <dt className={`text-sm ${muted}`}>Typical time to answer</dt>
          <dd className="mt-1 text-2xl font-semibold" data-figure="median">
            {s.medianSeconds === null ? '—' : `${s.medianSeconds.toFixed(1)} s`}
          </dd>
        </div>
        <div className={card}>
          <dt className={`text-sm ${muted}`}>Answered by the free stand-in</dt>
          <dd className="mt-1 text-2xl font-semibold" data-figure="stand-in">
            {s.standInAnswers}
          </dd>
        </div>
      </dl>

      {s.questions === 0 ? (
        <section className={`mt-6 ${card}`}>
          <p className={muted}>No questions to Nova yet this month.</p>
        </section>
      ) : (
        <>
          <section className={`mt-6 ${card}`} aria-labelledby="days-heading">
            <h2 id="days-heading" className="font-semibold">
              Questions each day
            </h2>
            <ol className="mt-4 flex h-32 items-end gap-[2px]" aria-label="Questions each day this month">
              {s.days.map((d) => (
                <li
                  key={d.date}
                  className="flex-1 rounded-t-sm bg-accent"
                  style={{ height: `${Math.max(d.questions ? 4 : 1, (d.questions / maxDay) * 100)}%` }}
                  title={`${d.date}: ${d.questions} question${d.questions === 1 ? '' : 's'}, ${formatMicroUsd(d.costMicroUsd)}`}
                  aria-label={`${d.date}: ${d.questions} questions`}
                />
              ))}
            </ol>
            <p className={`mt-2 flex justify-between text-xs ${muted}`}>
              <span>{s.days[0]?.date}</span>
              <span>{s.days.at(-1)?.date}</span>
            </p>
          </section>

          <section className={`mt-6 ${card}`} aria-labelledby="sure-heading">
            <h2 id="sure-heading" className="font-semibold">
              How sure Nova was
            </h2>
            <p className={`mt-1 text-sm ${muted}`}>
              For answers that say numbers. Low usually means short history or data that needs a refresh.
            </p>
            {sureTotal === 0 ? (
              <p className={`mt-3 text-sm ${muted}`}>No answers with numbers yet.</p>
            ) : (
              <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ['High', s.sure.high],
                    ['Medium', s.sure.medium],
                    ['Low', s.sure.low],
                  ] as const
                ).map(([name, n]) => (
                  <li key={name} className="text-sm" data-sure={name.toLowerCase()}>
                    <span className="font-semibold">{name}</span> · {n} ({Math.round((n / sureTotal) * 100)}%)
                  </li>
                ))}
              </ul>
            )}
          </section>

          {wholeCompany ? (
            <section className={`mt-6 ${card}`} aria-labelledby="people-heading">
              <h2 id="people-heading" className="font-semibold">
                By person
              </h2>
              <table className="mt-3 w-full border-collapse">
                <thead>
                  <tr className="border-b border-rule">
                    <th className={th}>Person</th>
                    <th className={th}>Questions</th>
                    <th className={th}>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {s.people.map((p) => (
                    <tr key={p.userId} className="border-b border-rule">
                      <td className={td}>{nameOf(p.userId)}</td>
                      <td className={td}>{p.questions}</td>
                      <td className={td}>{formatMicroUsd(p.costMicroUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}

          <section className={`mt-6 ${card}`} aria-labelledby="models-heading">
            <h2 id="models-heading" className="font-semibold">
              By AI model
            </h2>
            <table className="mt-3 w-full border-collapse">
              <thead>
                <tr className="border-b border-rule">
                  <th className={th}>Model</th>
                  <th className={th}>Questions</th>
                  <th className={th}>Cost</th>
                </tr>
              </thead>
              <tbody>
                {s.models.map((m) => (
                  <tr key={m.model} className="border-b border-rule">
                    <td className={td}>{m.model}</td>
                    <td className={td}>{m.questions}</td>
                    <td className={td}>{formatMicroUsd(m.costMicroUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </main>
  );
}
