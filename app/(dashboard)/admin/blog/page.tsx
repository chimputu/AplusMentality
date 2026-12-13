export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { Newspaper, Pencil, Plus } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { RefreshSourcesButton } from '@/components/blog/refresh-sources-button';
import { blogCategoryLabel } from '@/lib/blog';

export default async function AdminBlogPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';

  // University Admins see their institution's posts plus untagged roundups.
  const where =
    role === 'ADMIN' && user.institutionId
      ? { OR: [{ universityId: user.institutionId }, { universityId: null }] }
      : {};

  const posts = await prisma.blogPost.findMany({
    where,
    include: { university: { select: { name: true } } },
    orderBy: { publishedAt: 'desc' },
    take: 100,
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
            <Newspaper className="h-6 w-6 text-blue-600" aria-hidden="true" />
            Blog &amp; News
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish HELSB, HEA, university, and platform updates to /blog.
          </p>
        </div>
        <Link
          href="/admin/blog/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Post
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Official sources</h2>
        <p className="mt-1 text-sm text-slate-500">
          Check that the HELSB and HEA pages behind your posts are reachable before publishing a roundup.
        </p>
        <div className="mt-3">
          <RefreshSourcesButton />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {posts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No posts yet. Create the first one above.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {posts.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{post.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        post.isPublished
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {post.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {blogCategoryLabel(post.category)}
                    {post.university ? ` · ${post.university.name}` : ' · Platform-wide'}
                    {` · ${post.publishedAt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}`}
                    {` · ${post.sourceName}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {post.isPublished && (
                    <Link
                      href={`/blog/${post.slug}`}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-blue-600 transition hover:bg-blue-50 dark:hover:bg-blue-950/60"
                    >
                      View
                    </Link>
                  )}
                  <Link
                    href={`/admin/blog/${post.id}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isSuperAdmin && (
        <p className="text-xs text-slate-400">
          You are managing posts for your institution
          {user.institution?.name ? ` (${user.institution.name})` : ''} and untagged roundups.
        </p>
      )}
    </div>
  );
}
