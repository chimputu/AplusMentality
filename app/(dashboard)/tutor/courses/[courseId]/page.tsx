export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, PlayCircle, Users } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseScopeWhere } from '@/lib/auth/scope';
import ModuleList from '@/components/ModuleList';

interface PageProps {
  params: Promise<{ courseId: string }>;
}

export default async function TutorCourseWorkspacePage({ params }: PageProps) {
  await requireAuth(['TUTOR', 'LECTURER']);
  const { courseId } = await params;

  const scope = await getScopeContext();
  const where = buildCourseScopeWhere(scope);

  // Scope-checked: course must be inside the tutor's allowed scope
  const cd = await prisma.course.findFirst({
    where: { AND: [{ id: courseId }, where] },
    include: {
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
            include: { video: true, slides: true, quiz: true },
          },
        },
      },
      _count: { select: { enrollments: true } },
    },
  });
  if (!cd) notFound();

  const modules = cd.modules.map((m) => ({
    ...m,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
    lessons: m.lessons.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
    })),
  }));
  const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);

  const tools = [
    { href: '/tutor/videos', label: 'Videos' },
    { href: '/tutor/lecture-slides', label: 'Slides' },
    { href: '/tutor/quizzes', label: 'Quizzes' },
    { href: '/tutor/past-papers', label: 'Past papers' },
    { href: '/tutor/sessions', label: 'Sessions' },
  ];

  return (
    <div className="max-w-page mx-auto space-y-6">
      <Link href="/tutor/courses" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to courses
      </Link>

      <div className="bg-card rounded-xl border border-border p-6">
        <p className="text-xs font-medium text-primary">{cd.code}</p>
        <h1 className="text-2xl font-semibold text-foreground mt-1">{cd.title}</h1>
        {cd.description && <p className="text-sm text-muted-foreground mt-2">{cd.description}</p>}
        <div className="flex flex-wrap gap-4 mt-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><BookOpen className="h-4 w-4" />{modules.length} modules</span>
          <span className="flex items-center gap-1"><PlayCircle className="h-4 w-4" />{totalLessons} lessons</span>
          <span className="flex items-center gap-1"><Users className="h-4 w-4" />{cd._count.enrollments} enrolled</span>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {tools.map((t) => (
            <Link key={t.href} href={t.href} className="px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted">
              {t.label}
            </Link>
          ))}
        </div>
      </div>

      <ModuleList
        modules={modules}
        courseId={cd.id}
        isAdmin={false}
        quizBasePath="/tutor/quizzes?quiz="
        quizLabel="View Quiz"
      />
    </div>
  );
}
