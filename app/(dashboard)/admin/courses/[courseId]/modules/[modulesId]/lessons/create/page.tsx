import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import CreateLessonForm from '@/components/CreateLessonForm';

interface PageProps {
  params: Promise<{
    courseId: string;
    modulesId: string;   // ✅ match your folder name
  }>;
}

export default async function CreateLessonPage({ params }: PageProps) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { courseId, modulesId } = await params;

  const [course, module] = await Promise.all([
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

  if (!course || !module || module.courseId !== courseId) {
    notFound();
  }
  const c = course!;
  const m = module!;

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href={`/admin/courses/${courseId}`}
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground mb-4 transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {c.title}
      </Link>

      <PageHeader title={<>Create Lesson</>} description={<>Add a new lesson to <span className="font-semibold">{m.title}</span></>} className="mb-6" />

      <div className="bg-card rounded-xl shadow-sm border border-border p-6">
        <CreateLessonForm
          moduleId={modulesId}
          courseId={courseId}
          courseCode={c.code}
          programmeId={c.programmeId}
          institutionId={c.programme?.institutionId ?? null}
          year={c.year}
          period={c.period}
        />
      </div>
    </div>
  );
}