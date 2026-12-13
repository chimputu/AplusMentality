export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Logo } from '@/components/Logo';
import AppFooter from '@/components/AppFooter';
import { BLOG_CATEGORIES, blogCategoryLabel, isBlogCategoryKey } from '@/lib/blog';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Blog & Higher Education News | A+ Mentality',
  description:
    'HELSB loan award lists, HEA accreditation notices, and Zambian university updates — curated with source links.',
};

interface BlogIndexPageProps {
  searchParams: Promise<{ category?: string; q?: string; university?: string }>;
}

export default async function BlogIndexPage({ searchParams }: BlogIndexPageProps) {
  const params = await searchParams;
  const category = params.category && isBlogCategoryKey(params.category) ? params.category : null;
  const query = params.q?.trim() ?? '';
  const universityId = params.university?.trim() ?? '';

  const [posts, universities] = await Promise.all([
    prisma.blogPost.findMany({
      where: {
        isPublished: true,
        ...(category ? { category } : {}),
        ...(universityId ? { universityId } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' as const } },
                { summary: { contains: query, mode: 'insensitive' as const } },
                { content: { contains: query, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: { university: { select: { id: true, name: true } } },
      orderBy: { publishedAt: 'desc' },
      take: 60,
    }),
    prisma.university.findMany({
      where: { isActive: true, archivedAt: null },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const buildHref = (next: { category?: string | null; q?: string; university?: string }) => {
    const sp = new URLSearchParams();
    const cat = next.category !== undefined ? next.category : category;
    const q = next.q !== undefined ? next.q : query;
    const uni = next.university !== undefined ? next.university : universityId;
    if (cat) sp.set('category', cat);
    if (q) sp.set('q', q);
    if (uni) sp.set('university', uni);
    const qs = sp.toString();
    return qs ? `/blog?${qs}` : '/blog';
  };

  const tabs = [{ key: null as string | null, label: 'All' }, ...BLOG_CATEGORIES];

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="A+ Mentality home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Blog navigation">
            <Link href="/blog" className="text-blue-600 dark:text-blue-400" aria-current="page">Blog</Link>
            <Link href="/explore" className="hover:text-slate-900 dark:hover:text-white">Explore Universities</Link>
            <Link href="/sign-in" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold text-balance text-slate-900 dark:text-slate-50">
            Blog &amp; Higher Education News
          </h1>
          <p className="mt-2 text-pretty text-slate-600 dark:text-slate-300">
            HELSB loan award lists and appeals, HEA accreditation notices, and updates from
            Zambian universities — summarised by A+ Mentality, always linked to the official source.
          </p>
        </div>

        <form method="get" className="mt-6 flex flex-col gap-3 sm:flex-row" role="search">
          {category && <input type="hidden" name="category" value={category} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search news…"
              aria-label="Search blog posts"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm text-slate-900 shadow-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            name="university"
            defaultValue={universityId}
            aria-label="Filter by university"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All universities</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            Search
          </button>
        </form>

        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Blog categories">
          {tabs.map((tab) => {
            const isActive = (tab.key ?? null) === category;
            return (
              <Link
                key={tab.label}
                href={buildHref({ category: tab.key })}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                  isActive
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {posts.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">No posts found</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Nothing matches that filter yet. Try a different category or search term.
            </p>
            <Link
              href="/blog"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              View all posts <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                    {blogCategoryLabel(post.category)}
                  </span>
                  {post.university && (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {post.university.name}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-base font-semibold text-pretty text-slate-900 dark:text-slate-50">
                  <Link href={`/blog/${post.slug}`} className="hover:text-blue-700 dark:hover:text-blue-300">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-2 line-clamp-3 text-sm text-pretty text-slate-600 dark:text-slate-300">
                  {post.summary}
                </p>
                <div className="mt-auto pt-4">
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                    <time dateTime={post.publishedAt.toISOString()}>
                      {post.publishedAt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span>{post.sourceName}</span>
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      Read more <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <a
                      href={post.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
