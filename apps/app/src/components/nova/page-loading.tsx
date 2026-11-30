/**
 * S9 piece F (S9.5.1) · The loading look: soft grey blocks where the heading, cards, chart and table will
 * appear, inside the shell, with no spinner (Arnav, 1 Dec 2026: "Grey placeholder shapes"). The blocks
 * pulse gently only when the visitor allows motion. Screen readers hear "Loading your numbers".
 */
const block = 'rounded-card bg-paper-3 motion-safe:animate-pulse';

export function PageLoading() {
  return (
    <div data-slot="page-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading your numbers…</span>
      <div aria-hidden="true">
        <div className={`${block} h-8 w-64 max-w-full`} />
        <div className={`${block} mt-sm h-4 w-[28rem] max-w-full`} />
        <div className="mt-xl grid grid-cols-1 gap-md sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${block} h-32`} />
          ))}
        </div>
        <div className={`${block} mt-lg h-72`} />
        <div className={`${block} mt-lg h-48`} />
      </div>
    </div>
  );
}
