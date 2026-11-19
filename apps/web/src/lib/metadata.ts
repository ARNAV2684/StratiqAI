import type { Metadata } from 'next';
import { site } from './site';

/**
 * Title, description, canonical address and social tags for one page.
 * Titles and descriptions come from docs/website/seo.md.
 */
export function pageMetadata(page: {
  /** Without the " · StratiqAI" suffix; the layout adds it. */
  title: string;
  description: string;
  path: string;
  /** DRAFT pages stay out of search results. */
  noindex?: boolean;
  /** Use the title exactly as given (the home page). */
  absoluteTitle?: boolean;
  /** The social image for this page. Defaults to the site-wide one (app/opengraph-image.tsx). */
  image?: string;
}): Metadata {
  const fullTitle = page.absoluteTitle ? page.title : `${page.title} · ${site.name}`;
  // A page that sets openGraph replaces the layout's whole object, image included, so name it here.
  const images = [{ url: page.image ?? '/opengraph-image', width: 1200, height: 630, alt: site.headline }];
  return {
    title: page.absoluteTitle ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: page.path },
    robots: page.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'website',
      siteName: site.name,
      title: fullTitle,
      description: page.description,
      url: page.path,
      locale: 'en_US',
      images,
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description: page.description, images },
  };
}
