import { auth as clerkAuth } from '@clerk/nextjs/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

// GET: Analytics data for admin dashboard (ADMIN tenant-scoped, SUPER_ADMIN global)
export async function GET() {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      const { userId } = await clerkAuth();
      return NextResponse.json(
        { error: userId ? 'Forbidden' : 'Unauthorized' },
        { status: userId ? 403 : 401 }
      );
    }

    const isSuperAdmin = auth.role === 'SUPER_ADMIN';
    const institutionId = auth.user.institutionId;

    // SECURITY: Fail closed — tenant admins without an assigned institution get zero data
    if (!isSuperAdmin && !institutionId) {
      return NextResponse.json(
        { error: 'Admin must be assigned to an institution' },
        { status: 403 }
      );
    }

    const userScopeWhere = isSuperAdmin ? {} : { institutionId: institutionId! };
    const institutionScopeWhere = isSuperAdmin
      ? { isActive: true }
      : { id: institutionId!, isActive: true };
    const courseScopeWhere = isSuperAdmin
      ? {}
      : { programme: { institutionId: institutionId! } };
    const enrollmentScopeWhere = isSuperAdmin
      ? {}
      : { course: { programme: { institutionId: institutionId! } } };
    const assessmentScopeWhere = isSuperAdmin
      ? {}
      : { course: { programme: { institutionId: institutionId! } } };

    const tutorRequestScopeWhere = isSuperAdmin
      ? { studentId: { not: null } }
      : { studentId: { not: null }, tutor: { institutionId: institutionId! } };

    const now = new Date();
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      usersByRole,
      totalInstitutions,
      totalCourses,
      totalEnrollments,
      totalAssessments,
      recentUsers,
      // Time-series: user signups by date (last 7 days)
      userGrowth,
      // Time-series: enrollments by date (last 30 days)
      enrollmentActivity,
      // Top courses by enrollment count
      topCourses,
      // Conversion funnel metrics
      funnelSignUps,
      funnelEnrolledRows,
      funnelFirstQuizRows,
      funnelRetakeRows,
      funnelTutorRequestRows,
    ] = await Promise.all([
      prisma.user.count({ where: userScopeWhere }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { role: true },
        where: userScopeWhere,
      }),
      prisma.university.count({ where: institutionScopeWhere }),
      prisma.course.count({ where: courseScopeWhere }),
      prisma.enrollment.count({ where: enrollmentScopeWhere }),
      prisma.assessment.count({ where: assessmentScopeWhere }),
      prisma.user.findMany({
        where: userScopeWhere,
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          institution: { select: { shortName: true } },
        },
      }),
      // User signups grouped by date
      prisma.user.groupBy({
        by: ['createdAt'],
        _count: { createdAt: true },
        where: { ...userScopeWhere, createdAt: { gte: last7Days } },
      }),
      // Enrollments grouped by date
      prisma.enrollment.groupBy({
        by: ['enrolledAt'],
        _count: { enrolledAt: true },
        where: { ...enrollmentScopeWhere, enrolledAt: { gte: last30Days } },
      }),
      // Top courses by enrollment count
      prisma.course.findMany({
        where: courseScopeWhere,
        take: 5,
        orderBy: { enrollments: { _count: 'desc' } },
        select: {
          title: true,
          enrollments: { select: { id: true } },
        },
      }),
      prisma.user.count({ where: { ...userScopeWhere, role: 'STUDENT' } }),
      prisma.enrollment.findMany({
        where: enrollmentScopeWhere,
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.assessmentAttempt.findMany({
        where: { assessment: assessmentScopeWhere, submittedAt: { not: null } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.assessmentAttempt.findMany({
        where: { assessment: assessmentScopeWhere, attemptNumber: { gte: 2 } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.tutorRequest.findMany({
        where: tutorRequestScopeWhere,
        select: { studentId: true },
        distinct: ['studentId'],
      }),
    ]);

    // Format user growth data for LineChart
    const userGrowthChart = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(now.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const daySignups = userGrowth
        .filter((u) => u.createdAt.toISOString().split('T')[0] === dateStr)
        .reduce((sum, u) => sum + u._count.createdAt, 0);
      return { date: dateStr, users: daySignups };
    });

    // Format enrollment activity data for AreaChart (last 7 days)
    const enrollmentActivityChart = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(now.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const dayEnrollments = enrollmentActivity
        .filter((e) => e.enrolledAt.toISOString().split('T')[0] === dateStr)
        .reduce((sum, e) => sum + e._count.enrolledAt, 0);
      return { date: dateStr, enrollments: dayEnrollments };
    });

    // Format top courses for BarChart
    const topCoursesChart = topCourses.map((c) => ({
      name: c.title,
      enrollments: c.enrollments.length,
    }));

    return NextResponse.json({
      stats: {
        totalUsers,
        usersByRole,
        totalInstitutions,
        totalCourses,
        totalEnrollments,
        totalAssessments,
      },
      recentUsers,
      userGrowth: userGrowthChart,
      enrollmentActivity: enrollmentActivityChart,
      topCourses: topCoursesChart,
      funnel: {
        signUps: funnelSignUps,
        enrolled: funnelEnrolledRows.length,
        firstQuizCompleted: funnelFirstQuizRows.length,
        retakes: funnelRetakeRows.length,
        tutorRequests: funnelTutorRequestRows.length,
      },
    });
  } catch {
    console.error('GET /api/analytics error');
    return NextResponse.json(
      { error: 'Failed to fetch analytics' },
      { status: 500 }
    );
  }
}
