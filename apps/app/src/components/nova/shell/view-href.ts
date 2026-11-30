'use client';
/**
 * A link to a page inside the app that keeps the founder's date range and compare (S9.1.2: "Shareable
 * links keep the view"; Arnav's seam: "moving between pages keeps it"). Every in-app link uses it: the
 * menu, search, page buttons, Nova's answers and Nova's companion.
 *
 * The app's root layout reads cookies, so every page renders per request and reading the link here never
 * forces a page to wait on the browser.
 */
import { useSearchParams } from 'next/navigation';
import { withView } from '@/lib/shell/date-range';
import { useAppHref } from '../run-context';

export function useViewHref(): (to: string) => string {
  const appHref = useAppHref();
  const params = useSearchParams();
  return (to: string) => withView(appHref(to), params);
}
