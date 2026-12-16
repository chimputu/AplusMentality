export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Logo } from '@/components/Logo';
import AppFooter from '@/components/AppFooter';
import { blogCategoryLabel } from '@/lib/blog';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, isPublished: true },
    select: { title: true, summary: true, imageUrl: true },
  });
  if (!post) return { title: 'Post not found | A+ Mentality Blog' };
  return {
    title: `${post.title} | A+ Mentality Blog`,
    description: post.summary,
    ...(post.imageUrl ? { openGraph: { images: [{ url: post.imageUrl, alt: post.title }] } } : {}),
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, isPublished: true },
    include: { university: { select: { id: true, name: true } } },
  });
  if (!post) notFound();

  const paragraphs = post.content.split(/\n\s*\n/).filter(Boolean);

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="A+ Mentality home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium text-muted-foreground dark:text-slate-300" aria-label="Blog navigation">
            <Link href="/blog" aria-current="page" className="text-primary dark:text-primary">Blog</Link>
            <Link href="/explore" className="hover:text-slate-900 dark:hover:text-white">Explore Universities</Link>
            <Link href="/sign-in" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-narrow flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Blog
        </Link>

        <article className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-blue-100 bg-primary-light px-2.5 py-0.5 text-xs font-medium text-primary dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
              {blogCategoryLabel(post.category)}
            </span>
            {post.university && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-muted-foreground dark:bg-slate-800 dark:text-slate-300">
                {post.university.name}
              </span>
            )}
          </div>

          {post.imageUrl ? (
            // Plain <img>: cover images may come from Cloudinary or any pasted URL host.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt={post.title}
              className="mt-4 mb-6 max-h-[420px] w-full rounded-2xl object-cover"
            />
          ) : null}

          <h1 className="mt-4 text-2xl font-bold text-pretty text-slate-900 sm:text-3xl dark:text-slate-50">
            {post.title}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            <time dateTime={post.publishedAt.toISOString()}>
              {post.publishedAt.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </time>
            <span aria-hidden="true"> · </span>
            Source: {post.sourceName}
          </p>

          <p className="mt-5 text-base font-medium text-pretty text-slate-800 dark:text-slate-100">
            {post.summary}
          </p>

          <div className="mt-5 space-y-4">
            {paragraphs.map((paragraph, i) => (
              <p key={i} className="text-[15px] leading-relaxed whitespace-pre-wrap text-pretty text-foreground dark:text-slate-300">
                {paragraph}
              </p>
            ))}
          </div>

          <div className="mt-8 border-t border-slate-100 pt-5 dark:border-slate-800">
            <a
              href={post.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-primary-hover"
            >
              Read the original at {post.sourceName}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            <p className="mt-3 text-xs text-muted-foreground">
              Summarised by A+ Mentality with a link to the official source above. Always confirm
              critical dates and eligibility on the official page.
            </p>
          </div>
        </article>
      </main>

      <AppFooter />
    </div>
  );
}
