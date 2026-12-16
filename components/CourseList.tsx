'use client';

import { useRouter } from 'next/navigation';
import {
  BookOpen,
  ExternalLink,
  FileQuestion,
  FileText,
  GraduationCap,
  Pencil,
  Presentation,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import ConfirmModal from '@/components/ui/confirm-modal';
import { toast } from 'sonner';

interface Course {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: string | null;
  level: string | null;
  thumbnail?: string | null;
  isPublished: boolean;
  createdAt: string;
  // Display fields derived server-side in app/(dashboard)/admin/courses/page.tsx.
  institutionLabel?: string | null;
  instructorName?: string | null;
  instructorImage?: string | null;
  creator: {
    name: string | null;
  };
  _count?: {
    modules: number;
    enrollments: number;
    videos?: number;
    lectureSlides?: number;
    quizzes?: number;
    pastPapers?: number;
    tutorialSheets?: number;
  };
  modules?: any[];
  enrollments?: any[];
}

interface CourseListProps {
  courses: Course[];
  isAdmin?: boolean;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

interface AdminCourseCardProps {
  course: Course;
  isAdmin: boolean;
  onDeleteRequest: (id: string, title: string) => void;
  deleting: string | null;
}

/**
 * Unified admin course card — same visual language as the dashboard
 * catalog card: `h-28` cover with status badge + code pill, compact
 * `p-4` body, 4-column icon stats strip, and a Manage/View footer with
 * compact Edit/Delete icon buttons. Every text node is `truncate` /
 * `min-w-0` guarded so nothing clips at laptop widths.
 */
function AdminCourseCard({ course, isAdmin, onDeleteRequest, deleting }: AdminCourseCardProps) {
  const router = useRouter();
  const [imgBroken, setImgBroken] = useState(false);

  const manageHref = isAdmin ? `/admin/courses/${course.id}` : `/student/courses/${course.id}`;
  const enrolled = course._count?.enrollments || course.enrollments?.length || 0;

  const modulesCount = course._count?.modules || course.modules?.length || 0;
  const videosCount = course._count?.videos || 0;
  const slidesCount = course._count?.lectureSlides || 0;
  const quizzesCount = course._count?.quizzes || 0;
  const documentsCount = (course._count?.pastPapers || 0) + (course._count?.tutorialSheets || 0);

  const stats = [
    { Icon: Video, count: videosCount, label: 'Videos' },
    { Icon: Presentation, count: slidesCount, label: 'Slides' },
    { Icon: FileQuestion, count: quizzesCount, label: 'Quizzes' },
    { Icon: FileText, count: documentsCount, label: 'Documents' },
  ];

  // Readiness = share of content signals present (modules, videos, slides,
  // quizzes, published). Derived from real counts, not a stored score.
  const readinessSignals = [modulesCount > 0, videosCount > 0, slidesCount > 0, quizzesCount > 0, course.isPublished];
  const readiness = Math.round((readinessSignals.filter(Boolean).length / readinessSignals.length) * 100);

  return (
    <article
      onClick={() => router.push(manageHref)}
      className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-card border border-border bg-card shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-popover"
    >
      {/* Cover header — brand gradient #2563EB -> #4F46E5 with cap watermark */}
      <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-600">
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <GraduationCap className="h-10 w-10 text-white/25" />
        </div>
        {course.thumbnail && !imgBroken ? (
          // Plain <img>: course thumbnails come from many hosts, not only next/image remotePatterns.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={course.thumbnail}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            onError={() => setImgBroken(true)}
          />
        ) : null}
        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold ${
            course.isPublished
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${course.isPublished ? 'bg-emerald-500' : 'bg-amber-500'}`}
            aria-hidden="true"
          />
          {course.isPublished ? 'Published' : 'Draft'}
        </span>
        <span className="absolute top-3 right-3 max-w-[45%] truncate rounded-full border border-white/25 bg-blue-950/45 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
          {course.code}
        </span>
        {isAdmin && (
          <div className="absolute right-3 bottom-3 flex gap-1.5">
            <Link
              href={`/admin/courses/${course.id}/edit`}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Edit ${course.title}`}
              title="Edit Course"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteRequest(course.id, course.title);
              }}
              disabled={deleting === course.id}
              aria-label={`Delete ${course.title}`}
              title="Delete Course"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/95 text-red-600 shadow-sm backdrop-blur-sm transition-colors hover:bg-white disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 truncate font-semibold tracking-wide text-primary uppercase">
            {course.institutionLabel || course.category || 'General'}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 font-medium whitespace-nowrap text-muted-foreground">
            <Users className="h-4 w-4" aria-hidden="true" /> {enrolled} Enrolled
          </span>
        </div>

        <div className="min-w-0">
          <h3 className="line-clamp-1 text-lg font-bold text-foreground">{course.title}</h3>
          {course.instructorName ? (
            <div className="mt-2 flex items-center gap-2.5">
              {course.instructorImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={course.instructorImage}
                  alt=""
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-caption font-semibold text-primary">
                  {initials(course.instructorName)}
                </span>
              )}
              <span className="truncate text-sm text-muted-foreground">{course.instructorName}</span>
            </div>
          ) : null}
        </div>

        {/* Icon stats strip — centered, truncated labels: nothing overflows */}
        <div className="grid grid-cols-4 rounded-xl bg-background px-1 py-2.5">
          {stats.map(({ Icon, count, label }) => (
            <span key={label} title={`${label}: ${count}`} className="flex min-w-0 flex-col items-center gap-0.5 px-1">
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs leading-none font-semibold text-foreground tabular-nums">{count}</span>
              <span className="text-[10px] leading-none whitespace-nowrap text-slate-500 dark:text-muted-foreground">{label}</span>
            </span>
          ))}
        </div>

        {/* Course readiness */}
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Course Readiness
            </span>
            <span className="font-bold text-foreground tabular-nums">{readiness}%</span>
          </div>
          <div
            className="mt-1.5 h-1.5 rounded-full bg-border"
            role="progressbar"
            aria-valuenow={readiness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Course readiness ${readiness}%`}
          >
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${readiness}%` }} />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto flex items-center gap-2 border-t border-slate-100 px-4 pt-3 pb-4">
        <Link
          href={manageHref}
          onClick={(e) => e.stopPropagation()}
          className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-3 text-xs font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          {isAdmin ? 'Manage Course' : 'View Course'}
        </Link>
        <Link
          href={`/materials?courseId=${course.id}`}
          onClick={(e) => e.stopPropagation()}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-3 text-xs font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-slate-50 dark:bg-card dark:hover:bg-muted"
        >
          Materials
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export default function CourseList({ courses, isAdmin = false }: CourseListProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    setDeleting(id);
    try {
      const res = await fetch(`/api/courses?id=${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete course');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('An error occurred');
    } finally {
      setDeleting(null);
    }
  };

  if (courses.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/50 rounded-xl">
        <BookOpen className="w-16 h-16 text-foreground dark:text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground">No courses yet</h3>
        <p className="text-muted-foreground text-sm mt-1">
          {isAdmin ? 'Create your first course to get started!' : 'No courses available yet.'}
        </p>
        {isAdmin && (
          <Link
            href="/admin/courses/create"
            className="inline-block mt-4 bg-primary text-primary-foreground px-6 py-2 rounded-lg hover:bg-primary-hover transition"
          >
            Create Course
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <AdminCourseCard
            key={course.id}
            course={course}
            isAdmin={isAdmin}
            deleting={deleting}
            onDeleteRequest={(id, title) => setDeleteTarget({ id, title })}
          />
        ))}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Course?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This will permanently delete all modules, lessons, and student enrollments. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteConfirm}
        confirmButtonDisabled={deleting !== null}
      />
    </>
  );
}
