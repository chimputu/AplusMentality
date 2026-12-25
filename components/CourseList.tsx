'use client';

import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileQuestion,
  FileText,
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
import { CourseCard } from '@/components/course-card';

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
  modules?: unknown[];
  enrollments?: unknown[];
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

  const manageHref = isAdmin ? `/admin/courses/${course.id}` : `/student/courses/${course.id}`;
  const enrolled = course._count?.enrollments || course.enrollments?.length || 0;

  const modulesCount = course._count?.modules || course.modules?.length || 0;
  const videosCount = course._count?.videos || 0;
  const slidesCount = course._count?.lectureSlides || 0;
  const quizzesCount = course._count?.quizzes || 0;
  const documentsCount = (course._count?.pastPapers || 0) + (course._count?.tutorialSheets || 0);

  const stats = [
    {
      Icon: Video,
      count: videosCount,
      label: 'Videos',
      href: `${manageHref}?tab=materials#course-videos`,
    },
    {
      Icon: Presentation,
      count: slidesCount,
      label: 'Slides',
      href: `${manageHref}?tab=materials`,
    },
    {
      Icon: FileQuestion,
      count: quizzesCount,
      label: 'Quizzes',
      href: `${manageHref}?tab=assessments`,
    },
    {
      Icon: FileText,
      count: documentsCount,
      label: 'Documents',
      href: `${manageHref}?tab=materials`,
    },
  ];

  // Readiness = share of content signals present (modules, videos, slides,
  // quizzes, published). Derived from real counts, not a stored score.
  const readinessSignals = [modulesCount > 0, videosCount > 0, slidesCount > 0, quizzesCount > 0, course.isPublished];
  const readiness = Math.round((readinessSignals.filter(Boolean).length / readinessSignals.length) * 100);

  return (
    <CourseCard
      compact
      code={course.code}
      category={course.category || course.institutionLabel || 'General'}
      title={course.title}
      description={course.description}
      image={course.thumbnail}
      imageAlt={course.title}
      priceLabel="Free"
      href={manageHref}
      onClick={() => router.push(manageHref)}
      statusBadge={
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
            course.isPublished
              ? 'bg-[#DCFCE7] text-[#15803D]'
              : 'bg-[#FEF3C7] text-[#B45309]'
          }`}
        >
          {course.isPublished ? (
            <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
          ) : null}
          {course.isPublished ? 'Published' : 'Draft'}
        </span>
      }
      imageActions={
        isAdmin ? (
          <>
            <Link
              href={`/admin/courses/${course.id}/edit`}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Edit ${course.title}`}
              title="Edit Course"
              className="flex min-h-9 min-w-9 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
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
              className="flex min-h-9 min-w-9 items-center justify-center rounded-full bg-white/95 text-red-600 shadow-sm backdrop-blur-sm transition-colors hover:bg-white disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          {course.instructorName ? (
            <div className="flex min-w-0 items-center gap-2">
              {course.instructorImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={course.instructorImage}
                  alt=""
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[10px] font-semibold text-[#475569]">
                  {initials(course.instructorName)}
                </span>
              )}
              <span className="truncate text-xs font-medium text-[#475569]">
                {course.instructorName}
              </span>
            </div>
          ) : (
            <span className="truncate text-xs text-[#64748B]">Unassigned</span>
          )}
          <span className="flex shrink-0 items-center gap-1 font-medium whitespace-nowrap text-[#64748B]">
            <Users className="h-3.5 w-3.5" aria-hidden="true" /> {enrolled} Enrolled
          </span>
        </div>

        {/* Clickable icon + count material strip */}
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          {stats.map(({ Icon, count, label, href }) => (
            <Link
              key={label}
              href={href}
              onClick={(e) => e.stopPropagation()}
              title={`View ${label} (${count})`}
              aria-label={`View ${label} (${count})`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-600 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {count}
            </Link>
          ))}
        </div>

        {/* Course readiness */}
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#64748B]">Course Readiness</span>
            <span className="font-semibold text-[#0F172A] tabular-nums">{readiness}%</span>
          </div>
          <div
            className="mt-1 h-1.5 rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={readiness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Course readiness ${readiness}%`}
          >
            <div className="h-full rounded-full bg-[#2563EB] transition-all" style={{ width: `${readiness}%` }} />
          </div>
        </div>
      </div>
    </CourseCard>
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
