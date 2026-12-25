import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
    const { userId } = await requireAuth(['STUDENT']);

    // ✅ Detect content type and parse accordingly
    let courseId: string;
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = await req.json();
      courseId = body.courseId;
    } else {
      // form-data or urlencoded
      const formData = await req.formData();
      courseId = formData.get('courseId') as string;
    }

    if (!courseId) {
      return NextResponse.json(
        { error: 'Course ID is required' },
        { status: 400 }
      );
    }

    // Check if course exists and is published
    const course = await prisma.course.findUnique({
      where: { id: courseId, isPublished: true },
    });

    if (!course) {
      return NextResponse.json(
        { error: 'Course not found or not available' },
        { status: 404 }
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

    // Create enrollment
    await prisma.enrollment.create({
      data: {
        courseId,
        userId,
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