/** Welcome (S4.2.1): who Nova is, and what the founder gets. */
export function Welcome({ company, start }: { company: string; start: () => Promise<void> }) {
  return (
    <div className="flex flex-col items-start gap-md">
      <p className="text-xl leading-snug text-ink">
        Hi, I’m Nova, your AI CFO. Connect your books and I’ll tell you how long {company}’s money lasts, in
        plain English.
      </p>
      <ul className="list-disc space-y-2xs pl-lg text-md text-ink-2">
        <li>See your cash and how long it lasts.</li>
        <li>Know your revenue and spending without a spreadsheet.</li>
        <li>Ask me anything, answered from your own numbers.</li>
      </ul>
      <p className="text-sm text-muted">I read your numbers. I never change your books.</p>
      <form action={start}>
        <button type="submit" className="btn btn-primary">
          Let’s start
        </button>
      </form>
    </div>
  );
}
