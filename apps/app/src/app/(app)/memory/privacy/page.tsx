import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Nova’s memory and your privacy · StratiqAI' };

/**
 * S12.7.3 (final) · The memory privacy note for founders, linked from the Memory page. From the draft Arnav
 * kept on 3 Dec 2026 ("Keep it as the draft"), with "pause memory" as he chose it on 4 Dec 2026 ("Both", "The
 * whole company"), the database's region filled in, and suggestions as V1 makes them (Arnav, 4 Dec 2026: "Say
 * what V1 does today": the free stand-in on our side; if the paid helper is switched on, this note changes with
 * it). Before launch: check Anthropic's current commercial terms (how long it keeps API data, no training).
 */
export default function MemoryPrivacy() {
  return (
    <article className="max-w-[68ch] space-y-lg text-md text-ink-2">
      <header className="page-head">
        <p className="text-sm">
          <Link href="/memory" className="link">
            ← What Nova remembers
          </Link>
        </p>
        <h1 className="mt-sm text-3xl text-ink">What Nova remembers, and how you stay in control</h1>
      </header>

      <section>
        <h2 className="text-xl text-ink">What Nova remembers</h2>
        <p className="mt-xs">
          Things you tell it that help it give better answers: decisions and why you made them, what you
          believe will happen, your plans and goals, background about your business, how you like answers, and
          short summaries of past chats.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">What Nova never keeps as a memory</h2>
        <p className="mt-xs">
          Numbers from your books (cash, revenue, burn, runway: those always come fresh from your latest saved
          numbers), passwords, keys, bank or card numbers, personal details beyond a name and role, and
          anything about another company. If you tell Nova a number, like “an engineer costs about $12k a
          month”, it may repeat it, always marked “you told me”, and never in place of your real numbers.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">Nothing is kept without you</h2>
        <p className="mt-xs">
          After a chat, Nova may suggest something worth remembering. It’s only used once you keep it or edit
          it. Decisions you save in the Decision Lab, and short summaries of your chats, are remembered on
          their own, because they come from things you already did.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">Who can see your memories</h2>
        <p className="mt-xs">
          Only the members of your company. Viewers can see them but not change them. StratiqAI staff can’t
          see them by default. One company never sees another’s.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">See, fix and forget</h2>
        <p className="mt-xs">
          The Memory page lists everything Nova remembers, each with where it came from: the sentence you
          said, or the decision you saved. You can edit any memory, or forget it.{' '}
          <strong className="text-ink">Forget means deleted for good:</strong> the text is gone and never
          comes back in an answer. We only keep a note that something was forgotten, and when, with none of
          its content.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">Pausing memory</h2>
        <p className="mt-xs">
          Anyone in your company who can edit memories can pause memory for the whole company. While it’s
          paused, Nova keeps nothing new and uses none of its memories in answers. Nothing is deleted: switch
          it back on and Nova picks up where it left off. The Memory page shows who paused it, and when.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">Where your words go</h2>
        <ul className="mt-xs list-disc space-y-xs pl-lg">
          <li>
            Your memories are stored in StratiqAI’s database, run by Supabase, in the United States (Oregon).
          </li>
          <li>
            To find the right memories for a question, a small free tool turns words into a “meaning
            fingerprint”. It runs inside that same database company’s own system. Your words aren’t sent
            anywhere else for this step.
          </li>
          <li>
            Suggestions of what’s worth remembering come from a small helper on our side too. Your chat isn’t
            sent anywhere for this step.
          </li>
          <li>
            Your words do reach Anthropic, the company behind Nova’s brain, in one place: when Nova answers
            you, your question and the few memories it uses go to Anthropic to write the answer.
          </li>
        </ul>
      </section>
    </article>
  );
}
