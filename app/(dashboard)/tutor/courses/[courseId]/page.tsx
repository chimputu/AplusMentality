export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, PlayCircle, Users, ShieldCheck, Eye, PenLine, ClipboardList } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseScopeWhere } from '@/lib/auth/scope';
import ModuleList from '@/components/ModuleList';

interface PageProps {
  params: Promise<{ courseId: string }>;
}

export default async function TutorCourseWorkspacePage({ params }: PageProps) {
  const { user } = await requireAuth(['TUTOR', 'LECTURER']);
  const { courseId } = await params;

  const scope = await getScopeContext();
  const where = buildCourseScopeWhere(scope);

  // Scope-checked: course must be inside the tutor's allowed scope
  const [cd, tutor] = await Promise.all([
    prisma.course.findFirst({
      where: { AND: [{ id: courseId }, where] },
      include: {
        tutor: { select: { id: true, fullName: true } },
        modules: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              orderBy: { order: 'asc' },
              include: { video: true, slides: true, quiz: true },
            },
          },
        },
        assessments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            type: true,
            isPublished: true,
            attempts: {
              where: { submittedAt: { not: null } },
              select: { id: true, passed: true },
            },
          },
        },
        _count: { select: { enrollments: true } },
      },
    }),
    prisma.tutor.findFirst({
      where: { userId: user.id, isActive: true },
      select: { id: true },
    }),
  ]);
  if (!cd) notFound();

  const canEdit = Boolean(tutor && cd.tutorId === tutor.id);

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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-primary">{cd.code}</p>
            <h1 className="text-2xl font-semibold text-foreground mt-1">{cd.title}</h1>
            {cd.tutor?.fullName && (
              <p className="text-xs font-medium text-primary mt-1">Tutored by {cd.tutor.fullName}</p>
            )}
          </div>
          {canEdit ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Editing enabled
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              View only
            </span>
          )}
        </div>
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
          {!canEdit && !cd.tutorId && (
            <Link href="/tutor/teaching" className="px-3 py-1.5 text-sm rounded-lg bg-primary text-white hover:bg-primary-hover">
              Apply to teach this course
            </Link>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="bg-card rounded-xl border border-border p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">Assessments &amp; Marking</h2>
          </div>
          {cd.assessments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No assessments created for this course yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {cd.assessments.map((assessment) => {
                const pendingCount = assessment.attempts.filter((a) => a.passed === null).length;
                return (
                  <div key={assessment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{assessment.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {assessment.type} · {assessment.attempts.length} submission{assessment.attempts.length === 1 ? '' : 's'}
                        {pendingCount > 0 ? ` · ${pendingCount} pending review` : ''}
                      </p>
                    </div>
                    <Link
                      href={`/tutor/assessments/${assessment.id}/grading`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
                    >
                      <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark Submissions
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ModuleList
        modules={modules}
        courseId={cd.id}
        isAdmin={canEdit}
        basePath="/tutor"
        quizBasePath="/tutor/quizzes?quiz="
        quizLabel="View Quiz"
      />
    </div>
  );
}
