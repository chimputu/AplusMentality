export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { PageHeader } from '@/components/ui/page-shell';
import CreateLessonForm from '@/components/CreateLessonForm';

interface PageProps {
  params: Promise<{ courseId: string; modulesId: string }>;
}

export default async function TutorCreateLessonPage({ params }: PageProps) {
  const auth = await requireAuth(['TUTOR', 'LECTURER']);
  const { courseId, modulesId } = await params;

  const access = await checkCourseManageAccess(auth, courseId);
  if (!access.allowed) notFound();

  const [course, mod] = await Promise.all([
    prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        code: true,
        title: true,
        programmeId: true,
        year: true,
        period: true,
        programme: { select: { institutionId: true } },
      },
    }),
    prisma.module.findUnique({
      where: { id: modulesId },
      select: { id: true, title: true, courseId: true },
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
        title={<>Create Lesson</>}
        description={<>Add a new lesson to <span className="font-semibold">{mod.title}</span></>}
        className="mb-6"
      />

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <CreateLessonForm
          moduleId={mod.id}
          courseId={course.id}
          courseCode={course.code}
          programmeId={course.programmeId}
          institutionId={course.programme?.institutionId ?? null}
          year={course.year}
          period={course.period}
          basePath="/tutor"
        />
      </div>
    </div>
  );
}
