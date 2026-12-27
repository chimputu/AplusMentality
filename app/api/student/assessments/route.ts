// app/api/student/assessments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { findActiveRetakeWindow } from '@/lib/auth/enrollment';
import { pickCountingAttemptForStudent } from '@/lib/grading/gradebook';

// GET — list assessments for courses the student is enrolled in (ACTIVE or CARRIED),
// strictly scoped to the student's own institution.
export async function GET(req: NextRequest) {
  void req;
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const student = await prisma.user.findUnique({
      where: { clerkId: auth.userId },
      select: { id: true, clerkId: true, institutionId: true },
    });

    if (!student) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    // Fail closed if the student has no institution scope
    if (!student.institutionId) {
      return NextResponse.json([]);
    }

    // Enrollment-based access (includes ACTIVE and CARRIED courses, strictly inside own institution)
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId: student.clerkId,
        status: { in: ['ACTIVE', 'CARRIED'] },
        course: {
          isPublished: true,
          programme: { institutionId: student.institutionId },
        },
      },
      select: { courseId: true, status: true },
    });

    if (enrollments.length === 0) {
      return NextResponse.json([]);
    }

    const courseIds = enrollments.map((e) => e.courseId);
    const statusByCourse = new Map(enrollments.map((e) => [e.courseId, e.status]));

    const assessments = await prisma.assessment.findMany({
      where: {
        courseId: { in: courseIds },
        isPublished: true,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
        retakeWindows: {
          select: {
            id: true,
            title: true,
            openAt: true,
            closeAt: true,
            extraAttempts: true,
            studentIds: true,
            appliesToCarried: true,
          },
        },
        _count: {
          select: {
            questions: true,
            attempts: true,
          },
        },
        attempts: {
          where: { userId: student.clerkId },
          orderBy: { startedAt: 'desc' },
        },
        formResponses: {
          where: { userId: student.clerkId },
          orderBy: { submittedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            status: true,
            score: true,
            total: true,
            percentage: true,
            passed: true,
            gradeLetter: true,
            gradePoints: true,
            hasManual: true,
            submittedAt: true,
            syncedAt: true,
          },
        },
      },
    });

    const now = new Date();
    const payload = assessments.map(({ retakeWindows, formResponses, ...a }) => {
      const enrollmentStatus = statusByCourse.get(a.courseId) ?? null;
      const activeRetakeWindow = findActiveRetakeWindow(retakeWindows, {
        clerkUserId: student.clerkId,
        enrollmentStatus,
        now,
      });
      const countingAttempt = pickCountingAttemptForStudent(a.attempts, a.keepBestScore);
      const safeFormResponses = formResponses ?? [];
      const latestFormResponse = safeFormResponses[0] ?? null;
      return {
        ...a,
        countingAttempt,
        formResponses: safeFormResponses,
        latestFormResponse,
        enrollmentStatus,
        activeRetakeWindow: activeRetakeWindow
          ? {
              id: activeRetakeWindow.id,
              title: activeRetakeWindow.title,
              openAt: activeRetakeWindow.openAt,
              closeAt: activeRetakeWindow.closeAt,
              extraAttempts: activeRetakeWindow.extraAttempts,
            }
          : null,
      };
    });

    return NextResponse.json(payload);
  } catch (error) {
    console.error('[student/assessments GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assessments' },
      { status: 500 }
    );
  }
}
