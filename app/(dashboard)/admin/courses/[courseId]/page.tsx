export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Plus, 
  BookOpen, 
  Users, 
  PlayCircle, 
  Calendar,
  Edit,
  Trash2,
  ChevronDown,
  ChevronRight,
  Video,
  Presentation,
  FileQuestion
} from 'lucide-react';
import ModuleList from '@/components/ModuleList';
import { CourseAddContentMenu } from '@/components/course-videos/course-add-content-menu';
import { CourseVideosGrid } from '@/components/course-videos/video-player-modal';
import { formatDate } from '@/lib/date-format';

interface PageProps {
  params: Promise<{
    courseId: string;
  }>;
}

export default async function AdminCourseDetailPage({ params }: PageProps) {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const { courseId } = await params;

  // Fetch course with all related data
  const courseData = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      programme: {
        select: { institutionId: true },
      },
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
            include: {
              video: true,
              slides: true,
              quiz: true,
            },
          },
        },
      },
      videos: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      },
      enrollments: {
        include: {
          user: {
            select: { name: true, email: true },
          },
        },
      },
      creator: {
        select: { name: true, email: true },
      },
    },
  });

  // Handle course not found
  if (!courseData) {
    notFound();
  }

  // Tenant isolation: ADMIN can only view courses in their own institution
  if (role === 'ADMIN' && user.institutionId) {
    const courseInstitutionId = courseData.programme?.institutionId;
    if (courseInstitutionId && courseInstitutionId !== user.institutionId) {
      return notFound();
    }
  }
  const cd = courseData!;

  // ✅ Convert dates to strings
  const course = {
    ...cd,
    createdAt: cd.createdAt.toISOString(),
    updatedAt: cd.updatedAt.toISOString(),
    modules: cd.modules.map((mod) => ({
      ...mod,
      createdAt: mod.createdAt.toISOString(),
      updatedAt: mod.updatedAt.toISOString(),
      lessons: mod.lessons.map((lesson) => ({
        ...lesson,
        createdAt: lesson.createdAt.toISOString(),
        updatedAt: lesson.updatedAt.toISOString(),
      })),
    })),
    enrollments: cd.enrollments.map((enrollment) => ({
      ...enrollment,
      enrolledAt: enrollment.enrolledAt.toISOString(),
    })),
    videos: cd.videos.map((video) => ({
      ...video,
      createdAt: video.createdAt.toISOString(),
    })),
  };

  // Calculate totals
  const totalLessons = course.modules.reduce(
    (acc, module) => acc + module.lessons.length,
    0
  );

  return (
    <div className="max-w-page mx-auto space-y-6">
      {/* Back Button */}
      <Link
        href="/admin/courses"
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Courses
      </Link>

      {/* Course Header */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono bg-muted text-muted-foreground dark:text-muted-foreground px-2 py-1 rounded">
                {course.code}
              </span>
              <span className={`text-xs px-2.5 py-1 rounded-full ${
                course.isPublished
                  ? 'bg-success-bg dark:bg-success-bg text-success dark:text-success'
                  : 'bg-muted text-muted-foreground dark:text-muted-foreground'
              }`}>
                {course.isPublished ? 'Published' : 'Draft'}
              </span>
              {course.category && (
                <span className="text-xs px-2.5 py-1 bg-primary-light dark:bg-info-bg text-primary dark:text-primary rounded-full">
                  {course.category}
                </span>
              )}
              {course.level && (
                <span className={`text-xs px-2.5 py-1 rounded-full ${
                  course.level === 'Beginner' ? 'bg-green-50 dark:bg-success-bg text-success dark:text-success' :
                  course.level === 'Intermediate' ? 'bg-yellow-50 dark:bg-warning-bg text-yellow-700 dark:text-warning' :
                  course.level === 'Advanced' ? 'bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400' :
                  'bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400'
                }`}>
                  {course.level}
                </span>
              )}
            </div>

            {/* Title & Description */}
            <h1 className="text-2xl font-bold text-foreground mt-2">
              {course.title}
            </h1>
            {course.description && (
              <p className="text-muted-foreground dark:text-foreground mt-2 max-w-prose">
                {course.description}
              </p>
            )}

            {/* Creator info */}
            <p className="text-sm text-muted-foreground mt-2">
              Created by {course.creator?.name || 'Unknown'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2 flex-shrink-0">
            <Link
              href={`/admin/courses/${course.id}/edit`}
              className="inline-flex items-center gap-1.5 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm font-medium"
            >
              <Edit className="w-4 h-4" />
              Edit Course
            </Link>
            <CourseAddContentMenu
              courseId={course.id}
              programmeId={course.programmeId}
              institutionId={course.programme?.institutionId}
              year={course.year}
              period={course.period}
              modules={course.modules.map((m) => ({ id: m.id, title: m.title }))}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border dark:border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-light dark:bg-info-bg rounded-lg">
              <BookOpen className="w-5 h-5 text-primary dark:text-primary" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {course.modules.length}
              </p>
              <p className="text-xs text-muted-foreground">Modules</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-lg">
              <PlayCircle className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {totalLessons}
              </p>
              <p className="text-xs text-muted-foreground">Lessons</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 dark:bg-success-bg rounded-lg">
              <Users className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {course.enrollments.length}
              </p>
              <p className="text-xs text-muted-foreground">Students</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-muted dark:bg-muted rounded-lg">
              <Calendar className="w-5 h-5 text-muted-foreground dark:text-muted-foreground" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {formatDate(course.createdAt)}
              </p>
              <p className="text-xs text-muted-foreground">Created</p>
            </div>
          </div>
        </div>
      </div>

      {/* Modules Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Modules
          </h2>
          <Link
            href={`/admin/courses/${course.id}/modules/create`}
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 transition"
          >
            <Plus className="w-4 h-4" />
            Add Module
          </Link>
        </div>

        <ModuleList modules={course.modules} courseId={course.id} isAdmin={true} />
      </div>

      {/* Course Videos */}
      <div id="course-videos" className="scroll-mt-20 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Video className="h-5 w-5 text-primary" aria-hidden="true" />
            Course Videos
            <span className="rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300">
              {course.videos.length}
            </span>
          </h2>
        </div>
        <CourseVideosGrid
          videos={course.videos}
          editable
          emptyMessage="No videos yet. Use + Add Content → Upload / Add Video to add the first one."
        />
      </div>

      {/* Enrollments Section */}
      {course.enrollments.length > 0 && (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Enrolled Students ({course.enrollments.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Student
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Email
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Progress
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground uppercase">
                    Enrolled
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-gray-700">
                {course.enrollments.map((enrollment) => (
                  <tr key={enrollment.id} className="hover:bg-muted transition">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {enrollment.user.name || 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground dark:text-foreground">
                      {enrollment.user.email}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-gray-200 dark:bg-muted rounded-full h-2">
                          <div
                            className="bg-primary h-2 rounded-full transition-all"
                            style={{ width: `${enrollment.progress || 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {enrollment.progress || 0}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(enrollment.enrolledAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}