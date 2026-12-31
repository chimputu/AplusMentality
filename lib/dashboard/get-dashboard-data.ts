import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { buildCourseScopeWhere, type ScopeContext } from '@/lib/auth/scope';
import { getDashboardProgressForCourses, type DashboardCourseProgress } from '@/lib/progress';
import { isPlaceholderName, needsRealName } from '@/lib/auth/profile-name';
import type { Prisma } from '@/generated/prisma/client';

export interface DashboardCourse {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: string | null;
  thumbnail: string | null;
  isPublished: boolean;
  departmentLabel: string;
  instructorName: string | null;
  instructorImage: string | null;
  enrolledCount: number;
  counts: { videos: number; slides: number; quizzes: number; assignments: number; pastPapers: number; tests: number; assessments: number };
  progress: { label: string; percentage: number; completedItems: number | null; totalItems: number | null };
  manageHref: string;
  materialsHref: string;
}

export interface DashboardPendingItem {
  id: string;
  kind: string;
  label: string;
  detail: string;
  href: string;
  createdAt: string;
}

export interface DashboardActivityItem {
  id: string;
  kind: 'course' | 'video' | 'slide' | 'pastPaper' | 'announcement' | 'signup' | 'submission' | 'enrollment';
  label: string;
  detail: string;
  at: string;
}

export interface DashboardData {
  user: {
    firstName: string;
    role: string;
    roleLabel: string;
    scopeLabel: string;
    institutionName: string | null;
    institutionVerified: boolean | null;
    needsNameUpdate?: boolean;
  };
  isPlatformAdmin: boolean;
  isAdmin: boolean;
  kpis: {
    label: string;
    value: number;
    subLabel: string;
    icon: 'courses' | 'students' | 'materials' | 'assessments';
    href: string;
    subLinks?: { label: string; href: string }[];
  }[];
  courses: DashboardCourse[];
  publishedCount: number;
  draftCount: number;
  pendingApprovals: DashboardPendingItem[];
  pendingTotal: number;
  announcements: { id: string; title: string; content: string; createdAt: string; audienceLabel: string; href: string }[];
  banners: { id: string; title: string; message: string; createdAt: string; variant: string }[];
  snapshot: { title: string; lines: { label: string; value: string }[]; links: { label: string; href: string }[] } | null;
  activity: DashboardActivityItem[];
  setup: { hasPublished: boolean; hasVideo: boolean; hasAnnouncement: boolean; hasProgramme: boolean };
  programmes: { id: string; name: string; shortName: string | null; code: string | null }[];
  programmesHref: string;
  institutions: { id: string; name: string; shortName: string | null }[];
  videoCourseOptions: { id: string; code: string; title: string; programmeId: string }[];
  tutorInfo: { applicationStatus: string | null; pendingRequests: number; specialtyCount: number; isVerified: boolean } | null;
  announcementsHref: string;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Platform Owner',
  ADMIN: 'University Admin',
  LECTURER: 'Lecturer',
  TUTOR: 'Tutor',
  STUDENT: 'Student',
};

async function safe<T>(fallback: T, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

// Minimal row shapes for the narrowed Prisma selects below. (Inferring these
// from ReturnType<typeof prisma.x.findMany> picks the no-include overload.)
interface MeRow {
  id: string;
  firstName: string | null;
  name: string | null;
  email: string;
  year: number | null;
  period: string | null;
  institutionId: string | null;
  institution: { id: string; name: string; shortName: string | null; isVerified: boolean; isActive: boolean } | null;
}
interface CourseRow {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: string | null;
  thumbnail: string | null;
  isPublished: boolean;
  programmeId: string | null;
  creator: { name: string | null; firstName: string | null; imageUrl: string | null } | null;
  tutor: { fullName: string; avatarUrl: string | null } | null;
  programme: { name: string; shortName: string | null; institution: { name: string; shortName: string | null } | null } | null;
  _count: { videos: number; lectureSlides: number; pastPapers: number; quizzes: number; tests: number; assignments: number; assessments: number; enrollments: number };
}
interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
  institution: { name: string; shortName: string | null } | null;
}
interface TutorRequestRow {
  id: string;
  studentName: string;
  courseNeeded: string | null;
  createdAt: Date;
  tutor: { fullName: string };
}
interface ChangeRequestRow {
  id: string;
  createdAt: Date;
  user: { name: string | null; email: string };
  newInstitution: { name: string } | null;
}

function displayName(u: { firstName?: string | null; name?: string | null }): string {
  const candidates = [u.firstName, u.name?.split(' ')[0]];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed && !isPlaceholderName(trimmed)) return trimmed;
  }
  return 'there';
}

export async function getDashboardData(): Promise<DashboardData> {
  const auth = await requireAuth();
  const { userId, role } = auth;

  const me = await safe<MeRow | null>(null, () =>
    prisma.user.findUnique({
      where: { clerkId: userId },
      include: { institution: { select: { id: true, name: true, shortName: true, isVerified: true, isActive: true } } },
    }),
  );
  const institutionId = me?.institutionId ?? null;
  const institutionName = me?.institution?.shortName ?? me?.institution?.name ?? null;
  const isPlatformAdmin = role === 'SUPER_ADMIN';
  const isAdmin = isPlatformAdmin || role === 'ADMIN';

  // ── Tenant-scoped course filter (fail-closed for non-platform roles) ──
  let courseWhere: Prisma.CourseWhereInput;
  let tutorId: string | null = null;
  if (role === 'TUTOR') {
    const tutor = await safe(null as null | { id: string }, () =>
      prisma.tutor.findUnique({ where: { userId: me?.id ?? '' }, select: { id: true } }),
    );
    tutorId = tutor?.id ?? null;
  }
  if (isPlatformAdmin) {
    courseWhere = {};
  } else if (!institutionId) {
    courseWhere = { id: { in: [] } };
  } else if (role === 'ADMIN' || role === 'LECTURER') {
    courseWhere = { programme: { institutionId } };
  } else if (role === 'TUTOR') {
    courseWhere = tutorId
      ? { OR: [{ programme: { institutionId }, isPublished: true }, { tutorId }] }
      : { programme: { institutionId }, isPublished: true };
  } else {
    const scope: ScopeContext = {
      userId,
      role,
      institutionId,
      year: me?.year ?? null,
      period: me?.period ?? null,
      mode: 'OWN',
      readOnly: false,
    };
    courseWhere = buildCourseScopeWhere(scope);
  }

  const resourceWhere = { course: courseWhere };
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // ── Core queries (independent; one failure must not crash the page) ──
  const [
    coursesRaw,
    publishedCount,
    draftCount,
    studentUsersCount,
    recentSignups,
    videosCount,
    slidesCount,
    pastPapersCount,
    quizzesCount,
    testsCount,
    assignmentsCount,
    nativeAssessmentsCount,
    enrollmentsCount,
    myEnrollments,
    programmes,
    announcementsRaw,
    bannersRaw,
  ] = await Promise.all([
    safe([] as CourseRow[], () =>
      prisma.course.findMany({
        where: courseWhere,
        take: 50,
        orderBy: { updatedAt: 'desc' },
        include: {
          creator: { select: { name: true, firstName: true, imageUrl: true } },
          tutor: { select: { fullName: true, avatarUrl: true } },
          programme: {
            select: {
              name: true,
              shortName: true,
              institution: { select: { name: true, shortName: true } },
            },
          },
          _count: { select: { videos: true, lectureSlides: true, pastPapers: true, quizzes: true, tests: true, assignments: true, assessments: true, enrollments: true } },
        },
      }),
    ),
    safe(0, () => prisma.course.count({ where: { ...courseWhere, isPublished: true } })),
    safe(0, () => prisma.course.count({ where: { ...courseWhere, isPublished: false } })),
    // Enrolled students: for platform/university admins this is students in scope;
    // lecturer/tutor: students enrolled on scoped courses; student: unused (uses own enrollments).
    safe(0, () =>
      role === 'STUDENT'
        ? Promise.resolve(0)
        : prisma.user.count({
            where: {
              role: 'STUDENT',
              ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }),
            },
          }),
    ),
    safe(0, () =>
      prisma.user.count({
        where: {
          role: 'STUDENT',
          createdAt: { gte: thirtyDaysAgo },
          ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }),
        },
      }),
    ),
    safe(0, () => prisma.video.count({ where: resourceWhere })),
    safe(0, () => prisma.lectureSlide.count({ where: resourceWhere })),
    safe(0, () => prisma.pastPaper.count({ where: resourceWhere })),
    safe(0, () => prisma.quiz.count({ where: resourceWhere })),
    safe(0, () => prisma.test.count({ where: resourceWhere })),
    safe(0, () => prisma.assignment.count({ where: resourceWhere })),
    safe(0, () => prisma.assessment.count({ where: resourceWhere })),
    safe(0, () => prisma.enrollment.count({ where: { course: courseWhere } })),
    safe([] as { courseId: string; progress: number }[], () =>
      role === 'STUDENT'
        ? prisma.enrollment.findMany({ where: { userId }, select: { courseId: true, progress: true }, take: 200 })
        : Promise.resolve([]),
    ),
    safe([] as { id: string; name: string; shortName: string | null; code: string | null }[], () =>
      prisma.programme.findMany({
        where: isPlatformAdmin
          ? {}
          : institutionId
            ? { institutionId }
            : { id: { in: [] } },
        select: { id: true, name: true, shortName: true, code: true },
        orderBy: { name: 'asc' },
        take: 200,
      }),
    ),
    safe([] as AnnouncementRow[], () =>
      prisma.announcement.findMany({
        where: isPlatformAdmin
          ? {}
          : { OR: [{ institutionId: institutionId ?? undefined }, { institutionId: null }] },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { author: { select: { name: true } }, institution: { select: { name: true, shortName: true } } },
      }),
    ),
    safe([] as Awaited<ReturnType<typeof prisma.banner.findMany>>, () => {
      const now = new Date();
      return prisma.banner.findMany({
        where: {
          isActive: true,
          placement: { in: ['DASHBOARD', 'BOTH'] },
          startsAt: { lte: now },
          AND: [
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
            ...(isPlatformAdmin
              ? []
              : institutionId
                ? [{ OR: [{ scope: { in: ['GLOBAL' as const, 'ALL' as const] } }, { institutionId }, { targets: { some: { institutionId } } }] }]
                : [{ scope: { in: ['GLOBAL' as const, 'ALL' as const] } }]),
          ],
        },
        take: 3,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      });
    }),
  ]);

  // Per-course progress (student personal completion; staff avg/readiness),
  // bulk-computed from live records in lib/progress.ts.
  const progressByCourse = await safe(new Map<string, DashboardCourseProgress>(), () =>
    getDashboardProgressForCourses(
      userId,
      role,
      coursesRaw.map((c) => ({
        id: c.id,
        isPublished: c.isPublished,
        enrolledCount: c._count.enrollments,
        counts: {
          videos: c._count.videos,
          slides: c._count.lectureSlides,
          quizzes: c._count.quizzes,
          tests: c._count.tests,
          assignments: c._count.assignments,
          pastPapers: c._count.pastPapers,
          assessments: c._count.assessments,
        },
      })),
    ),
  );

  const courses: DashboardCourse[] = coursesRaw.map((c) => {
    const base =
      role === 'ADMIN' || role === 'SUPER_ADMIN'
        ? `/admin/courses/${c.id}`
        : role === 'LECTURER'
          ? `/lecturer/courses`
          : role === 'TUTOR'
            ? `/tutor/courses`
            : `/student/courses/${c.id}`;
    return {
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      category: c.category,
      thumbnail: c.thumbnail,
      isPublished: c.isPublished,
      departmentLabel:
        c.category || c.programme?.institution?.shortName || c.programme?.institution?.name || c.programme?.name || 'General',
      instructorName: c.tutor?.fullName || c.creator?.name || c.creator?.firstName || null,
      instructorImage: c.tutor?.avatarUrl || c.creator?.imageUrl || null,
      enrolledCount: c._count.enrollments,
      counts: {
        videos: c._count.videos,
        slides: c._count.lectureSlides,
        quizzes: c._count.quizzes,
        assignments: c._count.assignments,
        pastPapers: c._count.pastPapers,
        tests: c._count.tests,
        assessments: c._count.assessments,
      },
      progress: progressByCourse.get(c.id) ?? {
        label: role === 'STUDENT' ? 'Your Progress' : 'Course Readiness',
        percentage: 0,
        completedItems: null,
        totalItems: null,
      },
      manageHref: base,
      materialsHref: role === 'STUDENT' ? `/student/videos/${c.id}` : `${base}?tab=materials`,
    };
  });

  // ── KPIs (labels adapt to role; values are always live counts and link to real pages) ──
  const rolePrefix = isAdmin ? '/admin' : role === 'LECTURER' ? '/lecturer' : role === 'TUTOR' ? '/tutor' : '/student';
  const materialsTotal = videosCount + slidesCount + pastPapersCount;
  const assessmentsTotal = quizzesCount + testsCount + assignmentsCount + nativeAssessmentsCount;
  const kpis: DashboardData['kpis'] = [
    {
      label: role === 'STUDENT' ? 'Available Courses' : 'Active Courses',
      value: publishedCount + draftCount,
      subLabel: `${publishedCount} Published · ${draftCount} Drafts`,
      icon: 'courses',
      href: `${rolePrefix}/courses`,
      subLinks: isAdmin
        ? [
            { label: `${publishedCount} Published`, href: `${rolePrefix}/courses?status=published` },
            { label: `${draftCount} Drafts`, href: `${rolePrefix}/courses?status=draft` },
          ]
        : undefined,
    },
    role === 'STUDENT'
      ? {
          label: 'My Enrollments',
          value: myEnrollments.length,
          subLabel:
            myEnrollments.length === 0
              ? 'Enroll from your course catalog'
              : `${myEnrollments.filter((e) => e.progress >= 100).length} completed`,
          icon: 'students',
          href: '/student/courses',
        }
      : {
          label: 'Enrolled Students',
          value: Math.max(studentUsersCount, enrollmentsCount && role !== 'ADMIN' && !isPlatformAdmin ? enrollmentsCount : studentUsersCount),
          subLabel: recentSignups > 0 ? `+${recentSignups} new signups (30d)` : 'Student accounts in scope',
          icon: 'students',
          href: isAdmin ? '/admin/users' : role === 'LECTURER' ? '/lecturer/enrollments' : '/tutor/courses',
        },
    {
      label: 'Course Materials',
      value: materialsTotal,
      subLabel: `${videosCount} videos · ${slidesCount} slides · ${pastPapersCount} past papers`,
      icon: 'materials',
      href: role === 'TUTOR' ? '/tutor/videos' : `${rolePrefix}/materials`,
      subLinks: [
        { label: `${videosCount} videos`, href: `${rolePrefix}/videos` },
        { label: `${slidesCount} slides`, href: `${rolePrefix}/lecture-slides` },
        { label: `${pastPapersCount} past papers`, href: `${rolePrefix}/past-papers` },
      ],
    },
    {
      label: 'Assessments',
      value: assessmentsTotal,
      subLabel: `${quizzesCount} quizzes · ${testsCount} tests · ${assignmentsCount} assignments${nativeAssessmentsCount ? ` · ${nativeAssessmentsCount} native` : ''}`,
      icon: 'assessments',
      href: `${rolePrefix}/assessments`,
      subLinks: [
        { label: `${quizzesCount} quizzes`, href: `${rolePrefix}/quizzes` },
        { label: `${testsCount} tests`, href: `${rolePrefix}/tests` },
        { label: `${assignmentsCount} assignments`, href: `${rolePrefix}/assignments` },
        ...(nativeAssessmentsCount
          ? [{ label: `${nativeAssessmentsCount} native`, href: `${rolePrefix}/assessments` }]
          : []),
      ],
    },
  ];

  // ── Pending approvals (admins only; every item links to its real review page) ──
  let pendingApprovals: DashboardPendingItem[] = [];
  let pendingTotal = 0;
  if (isAdmin) {
    const tutorAppWhere: Prisma.TutorApplicationWhereInput = {
      status: 'PENDING',
      ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }),
    };
    const [tApps, tAppCount, tReqs, tReqCount, changes, changeCount, mats, matCount] = await Promise.all([
      safe([] as { id: string; fullName: string; submittedAt: Date }[], () =>
        prisma.tutorApplication.findMany({ where: tutorAppWhere, take: 3, orderBy: { submittedAt: 'desc' }, select: { id: true, fullName: true, submittedAt: true } }),
      ),
      safe(0, () => prisma.tutorApplication.count({ where: tutorAppWhere })),
      safe([] as TutorRequestRow[], () =>
        prisma.tutorRequest.findMany({
          where: { status: 'PENDING', ...(isPlatformAdmin ? {} : institutionId ? { tutor: { institutionId } } : { id: { in: [] } }) },
          take: 3,
          orderBy: { createdAt: 'desc' },
          select: { id: true, studentName: true, courseNeeded: true, createdAt: true, tutor: { select: { fullName: true } } },
        }),
      ),
      safe(0, () =>
        prisma.tutorRequest.count({
          where: { status: 'PENDING', ...(isPlatformAdmin ? {} : institutionId ? { tutor: { institutionId } } : { id: { in: [] } }) },
        }),
      ),
      safe([] as ChangeRequestRow[], () =>
        prisma.institutionChangeRequest.findMany({
          where: {
            status: 'PENDING',
            ...(isPlatformAdmin ? {} : institutionId ? { OR: [{ currentInstitutionId: institutionId }, { newInstitutionId: institutionId }] } : { id: { in: [] } }),
          },
          take: 3,
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { name: true, email: true } }, newInstitution: { select: { name: true } } },
        }),
      ),
      safe(0, () =>
        prisma.institutionChangeRequest.count({
          where: {
            status: 'PENDING',
            ...(isPlatformAdmin ? {} : institutionId ? { OR: [{ currentInstitutionId: institutionId }, { newInstitutionId: institutionId }] } : { id: { in: [] } }),
          },
        }),
      ),
      safe([] as { id: string; title: string; createdAt: Date }[], () =>
        prisma.material.findMany({
          where: { status: 'PENDING_REVIEW', ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }) },
          take: 3,
          orderBy: { createdAt: 'desc' },
          select: { id: true, title: true, createdAt: true },
        }),
      ),
      safe(0, () =>
        prisma.material.count({
          where: { status: 'PENDING_REVIEW', ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }) },
        }),
      ),
    ]);
    pendingTotal = tAppCount + tReqCount + changeCount + matCount;
    pendingApprovals = [
      ...tApps.map((a) => ({
        id: a.id,
        kind: 'Tutor application',
        label: a.fullName,
        detail: 'Tutor application awaiting review',
        href: `/admin/tutor-applications/${a.id}`,
        createdAt: a.submittedAt.toISOString(),
      })),
      ...tReqs.map((r) => ({
        id: r.id,
        kind: 'Tutor request',
        label: r.studentName,
        detail: `${r.courseNeeded || 'General tutoring'} · ${r.tutor.fullName}`,
        href: '/admin/tutor-requests',
        createdAt: r.createdAt.toISOString(),
      })),
      ...changes.map((c) => ({
        id: c.id,
        kind: 'Institution change',
        label: c.user.name || c.user.email,
        detail: `Requested: ${c.newInstitution?.name || '—'}`,
        href: '/admin/change-requests',
        createdAt: c.createdAt.toISOString(),
      })),
      ...mats.map((m) => ({
        id: m.id,
        kind: 'Material review',
        label: m.title,
        detail: 'Uploaded material pending moderation',
        href: '/admin/materials',
        createdAt: m.createdAt.toISOString(),
      })),
    ]
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .slice(0, 5);
  }

  // ── Snapshot card: platform-wide (SUPER_ADMIN) vs single-institution (ADMIN) ──
  let snapshot: DashboardData['snapshot'] = null;
  if (isPlatformAdmin) {
    const [instCount, verifiedInst, totalUsers, signups7d, totalEnrollments, dbOk] = await Promise.all([
      safe(0, () => prisma.university.count({ where: { isActive: true } })),
      safe(0, () => prisma.university.count({ where: { isActive: true, isVerified: true } })),
      safe(0, () => prisma.user.count()),
      safe(0, () => prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } })),
      safe(0, () => prisma.enrollment.count()),
      safe(false, async () => {
        await prisma.$queryRaw`SELECT 1`;
        return true;
      }),
    ]);
    snapshot = {
      title: 'Platform Overview',
      lines: [
        { label: 'Institutions onboard', value: String(instCount) },
        { label: 'Verified institutions', value: String(verifiedInst) },
        { label: 'Registered users', value: String(totalUsers) },
        { label: 'New signups (7 days)', value: String(signups7d) },
        { label: 'Total enrollments', value: String(totalEnrollments) },
        { label: 'Database', value: dbOk ? 'Connected' : 'Degraded' },
      ],
      links: [
        { label: 'Analytics', href: '/admin/analytics' },
        { label: 'Monitoring', href: '/admin/monitoring' },
        { label: 'System health', href: '/admin/system-health' },
        { label: 'Institutions', href: '/admin/institutions' },
      ],
    };
  } else if (role === 'ADMIN' && institutionId) {
    const [lecturers, tutors, students, progCount] = await Promise.all([
      safe(0, () => prisma.user.count({ where: { role: 'LECTURER', institutionId } })),
      safe(0, () => prisma.tutor.count({ where: { institutionId, isActive: true } })),
      safe(0, () => prisma.user.count({ where: { role: 'STUDENT', institutionId } })),
      safe(0, () => prisma.programme.count({ where: { institutionId } })),
    ]);
    snapshot = {
      title: `${institutionName ?? 'Your institution'} at a Glance`,
      lines: [
        { label: 'Verification', value: me?.institution?.isVerified ? 'Verified' : 'Not verified yet' },
        { label: 'Programmes', value: String(progCount) },
        { label: 'Lecturers', value: String(lecturers) },
        { label: 'Active tutors', value: String(tutors) },
        { label: 'Students', value: String(students) },
      ],
      links: [
        { label: 'Analytics', href: '/admin/analytics' },
        { label: 'Users', href: '/admin/users' },
        { label: 'Institutions', href: '/admin/institutions' },
      ],
    };
  }

  // ── Recent activity (real events only — staff/admins only; never expose admin or peer activity to students) ──
  const activity: DashboardActivityItem[] = role === 'STUDENT'
    ? []
    : await (async () => {
        const [actCourses, actVideos, actSlides, actPapers, actAnnouncements, actSignups, actAssignmentSubs, actAttempts] =
          await Promise.all([
            safe([] as { id: string; code: string; title: string; createdAt: Date }[], () =>
              prisma.course.findMany({ where: courseWhere, take: 2, orderBy: { createdAt: 'desc' }, select: { id: true, code: true, title: true, createdAt: true } }),
            ),
            safe([] as { id: string; title: string; createdAt: Date; course: { code: string } | null }[], () =>
              prisma.video.findMany({ where: resourceWhere, take: 2, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, createdAt: true, course: { select: { code: true } } } }),
            ),
            safe([] as { id: string; title: string; createdAt: Date }[], () =>
              prisma.lectureSlide.findMany({ where: resourceWhere, take: 2, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, createdAt: true } }),
            ),
            safe([] as { id: string; title: string; createdAt: Date }[], () =>
              prisma.pastPaper.findMany({ where: resourceWhere, take: 1, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, createdAt: true } }),
            ),
            safe([] as { id: string; title: string; createdAt: Date }[], () =>
              prisma.announcement.findMany({
                where: isPlatformAdmin ? {} : { OR: [{ institutionId: institutionId ?? undefined }, { institutionId: null }] },
                take: 2,
                orderBy: { createdAt: 'desc' },
                select: { id: true, title: true, createdAt: true },
              }),
            ),
            safe([] as { id: string; name: string | null; email: string; createdAt: Date }[], () =>
              prisma.user.findMany({
                where: { role: 'STUDENT', ...(isPlatformAdmin ? {} : institutionId ? { institutionId } : { id: { in: [] } }) },
                take: 2,
                orderBy: { createdAt: 'desc' },
                select: { id: true, name: true, email: true, createdAt: true },
              }),
            ),
            safe([] as { id: string; submittedAt: Date; assignment: { title: string } }[], () =>
              prisma.assignmentSubmission.findMany({
                where: { assignment: { course: courseWhere } },
                take: 2,
                orderBy: { submittedAt: 'desc' },
                select: { id: true, submittedAt: true, assignment: { select: { title: true } } },
              }),
            ),
            safe([] as { id: string; startedAt: Date; assessment: { title: string } }[], () =>
              prisma.assessmentAttempt.findMany({
                where: { assessment: { course: courseWhere } },
                take: 2,
                orderBy: { startedAt: 'desc' },
                select: { id: true, startedAt: true, assessment: { select: { title: true } } },
              }),
            ),
          ]);

        return [
          ...actCourses.map((c) => ({ id: `c-${c.id}`, kind: 'course' as const, label: `New course ${c.code}`, detail: c.title, at: c.createdAt.toISOString() })),
          ...actVideos.map((v) => ({ id: `v-${v.id}`, kind: 'video' as const, label: 'Video uploaded', detail: `${v.title}${v.course?.code ? ` · ${v.course.code}` : ''}`, at: v.createdAt.toISOString() })),
          ...actSlides.map((s) => ({ id: `s-${s.id}`, kind: 'slide' as const, label: 'Lecture slides added', detail: s.title, at: s.createdAt.toISOString() })),
          ...actPapers.map((p) => ({ id: `p-${p.id}`, kind: 'pastPaper' as const, label: 'Past paper added', detail: p.title, at: p.createdAt.toISOString() })),
          ...actAnnouncements.map((a) => ({ id: `a-${a.id}`, kind: 'announcement' as const, label: 'Announcement posted', detail: a.title, at: a.createdAt.toISOString() })),
          ...actSignups.map((u) => ({ id: `u-${u.id}`, kind: 'signup' as const, label: 'New student signup', detail: u.name || u.email, at: u.createdAt.toISOString() })),
          ...actAssignmentSubs.map((s) => ({ id: `as-${s.id}`, kind: 'submission' as const, label: 'Assignment submitted', detail: s.assignment.title, at: s.submittedAt.toISOString() })),
          ...actAttempts.map((a) => ({ id: `at-${a.id}`, kind: 'submission' as const, label: 'Assessment attempt started', detail: a.assessment.title, at: a.startedAt.toISOString() })),
        ]
          .sort((a, b) => +new Date(b.at) - +new Date(a.at))
          .slice(0, 8);
      })();

  // ── Tutor extras (keeps application/request status visible without the old tutor home) ──
  let tutorInfo: DashboardData['tutorInfo'] = null;
  if (role === 'TUTOR' && me) {
    const [profile, application, pendingRequests] = await Promise.all([
      safe(null as null | { isVerified: boolean; specialties: { id: string }[] }, () =>
        prisma.tutor.findUnique({ where: { userId: me.id }, select: { isVerified: true, specialties: { select: { id: true } } } }),
      ),
      safe(null as null | { status: string }, () =>
        prisma.tutorApplication.findUnique({ where: { userId: me.id }, select: { status: true } }),
      ),
      safe(0, () => prisma.tutorRequest.count({ where: { tutor: { userId: me.id }, status: 'PENDING' } })),
    ]);
    tutorInfo = {
      applicationStatus: application?.status ?? null,
      pendingRequests,
      specialtyCount: profile?.specialties.length ?? 0,
      isVerified: profile?.isVerified ?? false,
    };
  }

  const institutions = isPlatformAdmin
    ? await safe([] as { id: string; name: string; shortName: string | null }[], () =>
        prisma.university.findMany({ where: { isActive: true }, select: { id: true, name: true, shortName: true }, orderBy: { name: 'asc' }, take: 200 }),
      )
    : [];

  const resolvedUserNames = {
    firstName: !isPlaceholderName(me?.firstName)
      ? me?.firstName
      : !isPlaceholderName(auth.user.firstName)
        ? auth.user.firstName
        : me?.firstName ?? auth.user.firstName,
    name: !isPlaceholderName(me?.name)
      ? me?.name
      : !isPlaceholderName(auth.user.name)
        ? auth.user.name
        : me?.name ?? auth.user.name,
    email: me?.email ?? auth.user.email,
  };

  return {
    user: {
      firstName: displayName(resolvedUserNames),
      role,
      roleLabel: ROLE_LABELS[role] ?? role,
      scopeLabel: isPlatformAdmin ? 'All Institutions' : institutionName ?? 'No institution assigned',
      institutionName,
      institutionVerified: me?.institution?.isVerified ?? null,
      needsNameUpdate: needsRealName(resolvedUserNames),
    },
    isPlatformAdmin,
    isAdmin,
    kpis,
    courses,
    publishedCount,
    draftCount,
    pendingApprovals,
    pendingTotal,
    announcements: announcementsRaw.map((a) => ({
      id: a.id,
      title: a.title,
      content: a.content,
      createdAt: a.createdAt.toISOString(),
      audienceLabel: a.institution?.shortName || a.institution?.name || (isPlatformAdmin ? 'Global' : 'All students'),
      href: role === 'ADMIN' || role === 'SUPER_ADMIN' ? '/admin/announcements' : role === 'LECTURER' ? '/lecturer/announcements' : role === 'STUDENT' ? '/student/announcements' : '/tutor/announcements',
    })),
    banners: bannersRaw.map((b) => ({ id: b.id, title: b.title, message: b.message, createdAt: b.createdAt.toISOString(), variant: b.variant })),
    snapshot,
    activity,
    setup: {
      hasPublished: publishedCount > 0,
      hasVideo: videosCount > 0,
      hasAnnouncement: announcementsRaw.length > 0,
      hasProgramme: programmes.length > 0,
    },
    programmes: programmes.map((p) => ({ id: p.id, name: p.name, shortName: p.shortName, code: p.code })),
    programmesHref: isAdmin ? '/admin/programmes' : '/lecturer/courses/new',
    institutions,
    videoCourseOptions: coursesRaw
      .map((c) => ({ id: c.id, code: c.code, title: c.title, programmeId: (c as { programmeId?: string | null }).programmeId ?? '' }))
      .filter((c) => c.programmeId),
    tutorInfo,
    announcementsHref: isAdmin ? '/admin/announcements' : '/lecturer/announcements',
  };
}
