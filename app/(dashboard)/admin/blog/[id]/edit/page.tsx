export const dynamic = 'force-dynamic';

import { notFound } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { BlogPostForm } from '@/components/blog/blog-post-form';

interface EditBlogPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditBlogPostPage({ params }: EditBlogPostPageProps) {
  const { id } = await params;
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) notFound();
  if (
    role === 'ADMIN' &&
    post.universityId !== null &&
    post.universityId !== user.institutionId
  ) {
    notFound();
  }

  const universities = isSuperAdmin
    ? await prisma.university.findMany({
        where: { isActive: true, archivedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      })
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Edit Blog Post</h1>
        <p className="mt-1 text-sm text-slate-500">Changes go live on /blog when published.</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <BlogPostForm
          initial={{
            id: post.id,
            title: post.title,
            summary: post.summary,
            content: post.content,
            imageUrl: post.imageUrl,
            category: post.category,
            universityId: post.universityId,
            sourceName: post.sourceName,
            sourceUrl: post.sourceUrl,
            publishedAt: post.publishedAt.toISOString(),
            isPublished: post.isPublished,
          }}
          universities={universities}
          isSuperAdmin={isSuperAdmin}
          lockedUniversityId={user.institutionId ?? null}
          lockedUniversityName={user.institution?.name ?? null}
        />
      </div>
    </div>
  );
}
