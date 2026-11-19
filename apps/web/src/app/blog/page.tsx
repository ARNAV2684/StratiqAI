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
          <ul className="max-w-3xl divide-y divide-line border-y border-line">
            {posts.map((post) => (
              <li key={post.slug} className="py-8">
                <article>
                  <p className="eyebrow">{post.category}</p>
                  <h2 className="h-section mt-2 text-[1.5rem]">
                    <Link href={`/blog/${post.slug}`} className="hover:text-accent">
                      {post.title}
                    </Link>
                  </h2>
                  <p className="muted mt-3">{post.summary}</p>
                  <p className="muted mt-3 text-sm">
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
