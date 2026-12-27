import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  needsRealName,
  REAL_NAME_ENROLL_MESSAGE,
  REAL_NAME_REQUIRED_CODE,
} from '@/lib/auth/profile-name';

// GET – Get user's enrollments
export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId');

    const where: Record<string, unknown> = { userId };
    if (courseId) where.courseId = courseId;

    const enrollments = await prisma.enrollment.findMany({
      where,
      include: {
        course: {
          include: {
            modules: { include: { lessons: true } },
            creator: { select: { name: true, email: true } },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    return NextResponse.json(enrollments);
  } catch (error) {
    console.error('Error fetching enrollments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enrollments' },
      { status: 500 }
    );
  }
}

// POST – Enroll in a course (supports JSON + FormData)
export async function POST(req: NextRequest) {
  try {
    const { userId, user } = await requireAuth(['STUDENT']);

    // Require a real name before enrolling (blocks auto-generated names like user_1793666163753)
    if (needsRealName(user)) {
      return NextResponse.json(
        { error: REAL_NAME_ENROLL_MESSAGE, code: REAL_NAME_REQUIRED_CODE },
        { status: 400 }
      );
    }

    // ✅ Detect content type and parse accordingly
    let courseId: string;
    let requestedStatus: string | undefined;
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = await req.json();
      courseId = body.courseId;
      requestedStatus = typeof body.status === 'string' ? body.status.toUpperCase() : undefined;
    } else {
      // form-data or urlencoded
      const formData = await req.formData();
      courseId = formData.get('courseId') as string;
      const rawStatus = formData.get('status');
      requestedStatus = typeof rawStatus === 'string' ? rawStatus.toUpperCase() : undefined;
    }

    if (requestedStatus && requestedStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Only admins may create CARRIED or non-active enrolments.' },
        { status: 403 }
      );
    }

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    // Fail closed if the student has not completed institution/programme onboarding
    if (!user.institutionId || !user.programmeId) {
      return NextResponse.json(
        { error: 'Complete your institution and programme profile before enrolling.' },
        { status: 403 }
      );
    }

    // Check if course exists, is published, and belongs to the student's institution & programme
    const course = await prisma.course.findUnique({
      where: { id: courseId, isPublished: true },
      select: {
        id: true,
        programmeId: true,
        programme: { select: { institutionId: true } },
      },
    });

    if (!course) {
      return NextResponse.json(
        { error: 'Course not found or not available' },
        { status: 404 }
      );
    }

    if (
      course.programme?.institutionId !== user.institutionId ||
      course.programmeId !== user.programmeId
    ) {
      return NextResponse.json(
        { error: 'You can only self-enrol in courses within your own institution and programme.' },
        { status: 403 }
      );
    }

    // Prevent duplicate enrollment
    const existing = await prisma.enrollment.findUnique({
      where: {
        courseId_userId: {
          courseId,
          userId,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Already enrolled in this course' },
        { status: 400 }
      );
    }

    // Create enrollment (always ACTIVE / SELF_ENROL for students)
    await prisma.enrollment.create({
      data: {
        courseId,
        userId,
        status: 'ACTIVE',
        source: 'SELF_ENROL',
        progress: 0,
      },
    });

    // ✅ For form submissions: redirect back to courses page
    // If the request was JSON, return a 201 with a success message
    if (contentType.includes('application/json')) {
      return NextResponse.json(
        { message: 'Enrolled successfully' },
        { status: 201 }
      );
    }

    return NextResponse.redirect(new URL('/student/courses', req.url));
  } catch (error: unknown) {
    console.error('Error enrolling in course:', error);

    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Already enrolled in this course' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to enroll in course' },
      { status: 500 }
    );
  }
}

// DELETE – Unenroll from a course
export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId');

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    await prisma.enrollment.delete({
      where: {
        courseId_userId: {
          courseId,
          userId,
        },
      },
    });

    return NextResponse.json({ message: 'Unenrolled successfully' });
  } catch (error: unknown) {
    console.error('Error unenrolling:', error);

    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json(
        { error: 'Enrollment not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to unenroll' },
      { status: 500 }
    );
  }
}