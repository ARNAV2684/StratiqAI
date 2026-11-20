import { Area, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ProjPoint } from '@/engine/projection';
import { money } from '@/engine/format';

export default function MiniProjection({ base, alt, altLabel, height = 150 }: { base: ProjPoint[]; alt?: ProjPoint[]; altLabel?: string; height?: number }) {
  const data = base.slice(0, 24).map((p, i) => ({ label: p.label, base: Math.max(p.cash, 0), alt: alt ? Math.max(alt[i].cash, 0) : undefined }));
  return (
    <div style={{ height }} role="img" aria-label={alt ? `Cash over two years, today’s path against ${altLabel ?? 'the change'}` : 'Cash over the next two years on today’s path'}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: 'var(--color-muted)', fontSize: 12, fontFamily: 'var(--font-outlier)' }} tickLine={false} axisLine={false} interval={5} />
          <YAxis hide domain={[0, 'auto']} />
          <ReferenceLine y={0} stroke="var(--color-rule-2)" />
          <Tooltip
            cursor={{ stroke: 'var(--color-rule-2)' }}
            contentStyle={{ background: 'var(--color-paper-2)', border: '1px solid var(--color-rule-2)', borderRadius: 10, fontSize: 13, color: 'var(--color-ink)' }}
            labelStyle={{ color: 'var(--color-muted)' }}
            formatter={(v, n) => [money(Number(v), { compact: true }), n === 'base' ? 'Today’s path' : (altLabel ?? 'With change')]}
          />
          <Area type="monotone" dataKey="base" stroke={alt ? 'var(--color-muted)' : 'var(--color-cool)'} strokeDasharray={alt ? '4 4' : undefined} fill={alt ? 'transparent' : 'var(--color-cool)'} fillOpacity={0.08} strokeWidth={1.6} isAnimationActive={false} />
          {alt && <Line type="monotone" dataKey="alt" stroke="var(--color-cool)" strokeWidth={2} dot={false} isAnimationActive />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
