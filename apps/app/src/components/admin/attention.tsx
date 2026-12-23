import Link from 'next/link';
import type { AttentionItem } from '@/lib/admin/client-health';
import { a, Badge } from './ui';

const LABELS = { red: 'Broken', amber: 'Check', blue: 'Waiting' } as const;

/** Who needs our team right now, worst first (24 Dec 2026). */
export function Attention({ items }: { items: AttentionItem[] }) {
  return (
    <section className={`mt-6 ${a.card}`} aria-labelledby="attention-heading">
      <h2 id="attention-heading" className={a.h2}>
        Needs attention{items.length > 0 ? ` (${items.length})` : ''}
      </h2>
      {items.length === 0 ? (
        <p className={`mt-2 text-sm ${a.muted}`}>Nothing needs you right now.</p>
      ) : (
        <ul className="mt-2">
          {items.map((item) => (
            <li
              key={item.key}
              className="grid gap-x-4 gap-y-1 border-t border-rule py-sm text-sm first:border-t-0 sm:grid-cols-[80px_180px_1fr]"
            >
              <span>
                <Badge tone={item.tone}>{LABELS[item.tone]}</Badge>
              </span>
              <Link href={item.href} className={a.link}>
                {item.who}
              </Link>
              <span>{item.what}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
