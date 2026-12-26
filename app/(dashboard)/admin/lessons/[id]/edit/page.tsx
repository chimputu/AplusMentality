import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

// app/(dashboard)/admin/lessons/[id]/edit/page.tsx
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import CreateLessonForm from '@/components/CreateLessonForm';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function AdminLessonEditPage({ params }: PageProps) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { id } = await params;

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      video: true,
      slides: true,
      quiz: true,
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

  if (!lesson) {
    notFound();
  }

  const course = lesson.module.course;

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href={`/admin/courses/${course.id}`}
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {course.title}
      </Link>

      <PageHeader title={<>Edit Lesson</>} description={<>Editing <span className="font-semibold">{lesson.title}</span> in{' '}
          {lesson.module.title}</>} className="mb-6" />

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
          isEditing={true}
          initialData={{
            title: lesson.title,
            description: lesson.description,
            order: lesson.order,
            videoId: lesson.videoId,
            slidesId: lesson.slidesId,
            quizId: lesson.quizId,
            meetingUrl: lesson.meetingUrl,
          }}
        />
      </div>
    </div>
  );
}