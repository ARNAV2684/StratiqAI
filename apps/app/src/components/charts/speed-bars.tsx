/** Two or more rates as bars, the fastest the full width (the redesign, step 4). The words beside them are saved. */
export function SpeedBars({ bars }: { bars: { name: string; size: number; text: string; fill: string }[] }) {
  const most = Math.max(...bars.map((b) => Math.abs(b.size)), 1);
  return (
    <div className="speed">
      {bars.map((b) => (
        <div key={b.name}>
          <span>{b.name}</span>
          <b className="num">{b.text}</b>
          <i
            aria-hidden="true"
            style={{
              ['--w' as string]: `${Math.max(2, (Math.abs(b.size) / most) * 100)}%`,
              ['--k' as string]: b.fill,
              opacity: b.size < 0 ? 0.4 : 1,
            }}
          />
        </div>
      ))}
    </div>
  );
}
