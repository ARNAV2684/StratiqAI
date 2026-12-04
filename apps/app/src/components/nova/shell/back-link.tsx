'use client';
/**
 * "Back to Command Center" above a page opened from a card's "More details" (polish item 14). It goes to the
 * page the founder came from, keeping their date range; reached from the menu, the page shows nothing here.
 */
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft } from '@stratiq/ui/nova/kit';
import { backTarget, type BackPage } from '@/lib/shell/back-from';
import { useViewHref } from './view-href';

export function BackLink({ pages }: { pages: readonly BackPage[] }) {
  const params = useSearchParams();
  const href = useViewHref();
  const target = backTarget(params, pages, usePathname() ?? '');
  if (!target) return null;
  return (
    <Link
      href={href(target.to)}
      data-slot="back-link"
      className="no-print mb-md inline-flex min-h-[44px] items-center gap-2xs text-sm text-ink-2 hover:text-ink"
    >
      <ArrowLeft size={14} aria-hidden="true" /> Back to {target.label}
    </Link>
  );
}
