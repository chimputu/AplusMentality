export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { PageHeader } from '@/components/ui/page-shell';
import CreateModuleForm from '@/components/CreateModuleForm';

interface PageProps {
  params: Promise<{ courseId: string; modulesId: string }>;
}

export default async function TutorEditModulePage({ params }: PageProps) {
  const auth = await requireAuth(['TUTOR', 'LECTURER']);
  const { courseId, modulesId } = await params;

  const access = await checkCourseManageAccess(auth, courseId);
  if (!access.allowed) notFound();

  const [course, mod] = await Promise.all([
    prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, code: true },
    }),
    prisma.module.findUnique({
      where: { id: modulesId },
      select: { id: true, title: true, description: true, order: true, courseId: true },
    }),
  ]);
  if (!course || !mod || mod.courseId !== courseId) notFound();

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href={`/tutor/courses/${courseId}`}
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {course.title}
      </Link>

      <PageHeader
        title={<>Edit Module</>}
        description={<>Update <span className="font-semibold">{mod.title}</span> in {course.title} ({course.code})</>}
        className="mb-6"
      />

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <CreateModuleForm
          courseId={courseId}
          moduleId={mod.id}
          initialData={{
            title: mod.title,
            description: mod.description,
            order: mod.order,
          }}
          isEditing
          basePath="/tutor"
        />
      </div>
    </div>
  );
}
