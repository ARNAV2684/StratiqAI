/**
 * S9 piece F (S9.5.1) · The loading look: soft shapes where the heading, cards, chart and table will appear,
 * inside the shell, with no spinner (Arnav, 1 Dec 2026: "Grey placeholder shapes"). They pulse gently only when the
 * visitor allows motion. Screen readers hear "Loading your numbers". The redesign, step 6: the shapes are glass, laid
 * out like the pages they stand in for.
 */
const line = 'rounded-full bg-paper-3 motion-safe:animate-pulse';
const card = 'panel card gap-sm';

export function PageLoading() {
  return (
    <div data-slot="page-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading your numbers…</span>
      <div aria-hidden="true" className="stack">
        <div className="page-head">
          <div className={`${line} h-8 w-64 max-w-full`} />
          <div className={`${line} mt-sm h-4 w-[24rem] max-w-full`} />
        </div>
        <div className="row" style={{ ['--c' as string]: 'minmax(0,1fr) minmax(0,2fr)' }}>
          <div className={`${card} h-72`}>
            <div className={`${line} h-4 w-1/2`} />
            <div className={`${line} h-12 w-3/4`} />
          </div>
          <div className={`${card} h-72`}>
            <div className={`${line} h-4 w-1/4`} />
            <div className="flex-1 rounded-card bg-paper-3 motion-safe:animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={card}>
              <div className={`${line} h-4 w-1/2`} />
              <div className={`${line} h-8 w-3/4`} />
            </div>
          ))}
        </div>
        <div className={`${card} h-48`}>
          <div className={`${line} h-4 w-1/4`} />
          <div className={`${line} h-4 w-full`} />
          <div className={`${line} h-4 w-full`} />
          <div className={`${line} h-4 w-2/3`} />
        </div>
      </div>
    </div>
  );
}
