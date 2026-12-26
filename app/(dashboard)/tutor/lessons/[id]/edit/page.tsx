export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkLessonManageAccess } from '@/lib/auth/course-access';
import { PageHeader } from '@/components/ui/page-shell';
import CreateLessonForm from '@/components/CreateLessonForm';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function TutorLessonEditPage({ params }: PageProps) {
  const auth = await requireAuth(['TUTOR', 'LECTURER']);
  const { id } = await params;

  const access = await checkLessonManageAccess(auth, id);
  if (!access.allowed) notFound();

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      module: {
        include: {
          course: {
            select: {
              id: true,
              title: true,
              code: true,
              programmeId: true,
              year: true,
              period: true,
              programme: { select: { institutionId: true } },
            },
          },
        },
      },
    },
  });
  if (!lesson) notFound();

  const course = lesson.module.course;

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href={`/tutor/courses/${course.id}`}
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {course.title}
      </Link>

      <PageHeader
        title={<>Edit Lesson</>}
        description={<>Update <span className="font-semibold">{lesson.title}</span> in {course.title} ({course.code})</>}
        className="mb-6"
      />

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <CreateLessonForm
          moduleId={lesson.moduleId}
          courseId={course.id}
          courseCode={course.code}
          programmeId={course.programmeId}
          institutionId={course.programme?.institutionId ?? null}
          year={course.year}
          period={course.period}
          lessonId={lesson.id}
          basePath="/tutor"
          initialData={{
            title: lesson.title,
            description: lesson.description,
            order: lesson.order,
            videoId: lesson.videoId,
            slidesId: lesson.slidesId,
            quizId: lesson.quizId,
            meetingUrl: lesson.meetingUrl,
          }}
          isEditing
        />
      </div>
    </div>
  );
}
