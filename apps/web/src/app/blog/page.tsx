import Link from 'next/link';
import { ClosingBand, PageTop } from '@/components/blocks';
import { formatDate, getPosts } from '@/lib/blog';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata({
  title: 'Blog',
  description:
    'Practical thinking on runway, cash, hiring and fundraising, for founders who are also the finance team.',
  path: '/blog',
});

export default function BlogPage() {
  const posts = getPosts();
  return (
    <>
      <PageTop
        title="Blog"
        intro="Practical thinking on runway, cash, hiring and fundraising, for founders who are also the finance team."
      />

      <section className="section" aria-label="Posts">
        <div className="container-page">
          <ul className="grid gap-md md:grid-cols-2">
            {posts.map((post) => (
              <li key={post.slug}>
                <article className="group relative flex h-full flex-col rounded-[14px] border border-rule bg-paper-2 p-lg transition-colors duration-short hover:border-rule-2">
                  <p className="chip self-start">{post.category}</p>
                  <h2 className="mt-md text-xl font-medium leading-snug tracking-[-0.015em] text-ink">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="after:absolute after:inset-0 group-hover:text-accent"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  <p className="mt-sm flex-1 text-ink-2">{post.summary}</p>
                  <p className="mt-md text-sm text-muted">
                    <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} min read
                  </p>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ClosingBand />
    </>
  );
}
