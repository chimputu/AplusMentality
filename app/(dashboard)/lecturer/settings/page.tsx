import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { User, Mail, MapPin, BookOpen, Video, Presentation, FileText, FileQuestion, Megaphone, Users, ClipboardList } from 'lucide-react';

export default async function LecturerSettingsPage() {
  const { userId, user } = await requireAuth(['LECTURER']);

  // Fetch lecturer profile
  let dbUser: any = null;
  try {
    dbUser = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        name: true,
        institution: {
          select: {
            shortName: true,
            name: true,
          },
        },
      },
    });
  } catch (err) {
    console.error('[LecturerSettings] Failed to fetch data:', err);
  }

  // Fetch lecturer stats
  let stats: { courses: number; enrollments: number; assessments: number } = {
    courses: 0,
    enrollments: 0,
    assessments: 0,
  };
  try {
    if (dbUser) {
      const [coursesCount, enrollmentsCount, assessmentsCount] = await Promise.all([
        prisma.course.count({ where: { createdBy: dbUser.id } }),
        prisma.enrollment.count({ where: { course: { createdBy: dbUser.id } } }),
        prisma.assessment.count({ where: { createdBy: dbUser.id } }),
      ]);
      stats = {
        courses: coursesCount,
        enrollments: enrollmentsCount,
        assessments: assessmentsCount,
      };
    }
  } catch (err) {
    console.error('[LecturerSettings] Failed to fetch stats:', err);
  }

  const displayName = user?.firstName || user?.name || 'Lecturer';
  const email = user?.email || '';
  const institutionName = user?.institution?.shortName || user?.institution?.name || null;

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={<>Settings</>} description={<>Manage your lecturer profile and account settings</>} className="mb-6" />

      {/* Profile Information */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <User className="w-5 h-5" />
          Profile Information
        </h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Full Name
              </label>
              <p className="text-foreground">{displayName}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Email
              </label>
              <p className="text-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-muted-foreground" />
                {email}
              </p>
            </div>
          </div>

          {institutionName && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Institution
                </label>
                <p className="text-foreground flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  {institutionName}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lecturer Stats */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Teaching Overview
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-muted dark:bg-card rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-info-bg dark:bg-info-bg text-primary dark:text-primary rounded-lg flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.courses}</p>
                <p className="text-sm text-muted-foreground">Courses</p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted dark:bg-card rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-success-bg dark:bg-success-bg text-success rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.enrollments}</p>
                <p className="text-sm text-muted-foreground">Enrollments</p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted dark:bg-card rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg flex items-center justify-center">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stats.assessments}</p>
                <p className="text-sm text-muted-foreground">Assessments</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Quick Links
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="/lecturer/courses"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <BookOpen className="w-5 h-5 text-primary dark:text-primary" />
            <div>
              <p className="font-medium text-foreground text-sm">My Courses</p>
              <p className="text-xs text-muted-foreground">Manage your courses</p>
            </div>
          </a>
          <a
            href="/lecturer/videos"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <Video className="w-5 h-5 text-destructive" />
            <div>
              <p className="font-medium text-foreground text-sm">Videos</p>
              <p className="text-xs text-muted-foreground">Upload and manage videos</p>
            </div>
          </a>
          <a
            href="/lecturer/lecture-slides"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <Presentation className="w-5 h-5 text-yellow-600 dark:text-warning" />
            <div>
              <p className="font-medium text-foreground text-sm">Lecture Slides</p>
              <p className="text-xs text-muted-foreground">Share lecture materials</p>
            </div>
          </a>
          <a
            href="/lecturer/past-papers"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <FileText className="w-5 h-5 text-success" />
            <div>
              <p className="font-medium text-foreground text-sm">Past Papers</p>
              <p className="text-xs text-muted-foreground">Upload exam papers</p>
            </div>
          </a>
          <a
            href="/lecturer/quizzes"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <FileQuestion className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <div>
              <p className="font-medium text-foreground text-sm">Quizzes & Tests</p>
              <p className="text-xs text-muted-foreground">Create assessments</p>
            </div>
          </a>
          <a
            href="/lecturer/announcements"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <Megaphone className="w-5 h-5 text-primary dark:text-primary" />
            <div>
              <p className="font-medium text-foreground text-sm">Announcements</p>
              <p className="text-xs text-muted-foreground">Post to students</p>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
