import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import CreateCourseForm from '@/components/CreateCourseForm';

interface PageProps {
  params: Promise<{
    courseId: string;
  }>;
}

export default async function AdminCourseEditPage({ params }: PageProps) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { courseId } = await params;

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      creator: {
        select: { name: true, email: true },
      },
      modules: {
        include: {
          lessons: true,
        },
      },
    },
  });

  if (!course) {
    notFound();
  }
  const c = course!;

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href={`/admin/courses/${courseId}`}
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {c.title}
      </Link>

      <PageHeader title={<>Edit Course</>} description={<>Editing <span className="font-semibold">{c.title}</span> ({c.code})</>} className="mb-6" />

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <CreateCourseForm
          initialData={{
            code: c.code,
            title: c.title,
            description: c.description || '',
            category: c.category || '',
            level: c.level || 'Beginner',
            thumbnail: c.thumbnail || null,
            tutoringWorkloadLevel: c.tutoringWorkloadLevel ?? null,
          }}
          isEditing={true}
          courseId={courseId}
        />
      </div>
    </div>
  );
}