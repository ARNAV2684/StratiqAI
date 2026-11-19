import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClosingBand } from '@/components/blocks';
import { formatDate, getPost, getPosts } from '@/lib/blog';
import { Markdown } from '@/lib/markdown';
import { pageMetadata } from '@/lib/metadata';
import { site, siteUrl } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

// Only published posts have pages. Anything else is a 404 (held posts redirect in next.config.ts).
export const dynamicParams = false;

export function generateStaticParams() {
  return getPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  const base = pageMetadata({
    title: post.title,
    description: post.summary,
    path: `/blog/${post.slug}`,
    image: `/blog/${post.slug}/opengraph-image`,
  });
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: post.date, authors: [post.author] },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.summary,
    datePublished: post.date,
    author: { '@type': 'Organization', name: post.author },
    publisher: { '@type': 'Organization', name: site.name },
    mainEntityOfPage: `${siteUrl}/blog/${post.slug}`,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="section">
        <div className="container-page">
          <p>
            <Link href="/blog" className="link font-medium">
              ← All posts
            </Link>
          </p>
          <header className="mt-8 max-w-3xl">
            <p className="eyebrow">{post.category}</p>
            <h1 className="h-display mt-3 text-[clamp(1.875rem,4.4vw,2.75rem)]">{post.title}</h1>
            <p className="muted mt-4 text-sm">
              <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} min read ·{' '}
              {post.author}
            </p>
          </header>
          <div className="prose mt-10">
            <Markdown source={post.body} />
          </div>
        </div>
      </article>
      <ClosingBand />
    </>
  );
}
