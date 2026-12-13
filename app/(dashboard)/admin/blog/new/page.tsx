export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { BlogPostForm } from '@/components/blog/blog-post-form';

export default async function NewBlogPostPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';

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
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">New Blog Post</h1>
        <p className="mt-1 text-sm text-slate-500">
          Publish an update to /blog with attribution to its official source.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <BlogPostForm
          universities={universities}
          isSuperAdmin={isSuperAdmin}
          lockedUniversityId={user.institutionId ?? null}
          lockedUniversityName={user.institution?.name ?? null}
        />
      </div>
    </div>
  );
}
