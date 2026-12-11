import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, isUserAuthorizedForCourse, TenantScopeError } from '@/lib/auth/scope';

// POST: Lecturer creates a new quiz (tenant-scoped & course-ownership verified)
export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    assertPermission(user, 'assessments:manage');

    const body = await req.json();
    const { title, description, courseId, questions } = body;

    if (!title || !courseId) {
      return NextResponse.json({ error: 'Title and courseId are required' }, { status: 400 });
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        tutorId: true,
        createdBy: true,
        year: true,
        period: true,
        programme: { select: { institutionId: true } },
      },
    });
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    assertTenantScope(user, course.programme?.institutionId ?? null);
    if (user.role === 'LECTURER') {
      const authorized = await isUserAuthorizedForCourse(user, course);
      if (!authorized) {
        return NextResponse.json({ error: 'Forbidden: You are not assigned to this course.' }, { status: 403 });
      }
    }

    const quiz = await prisma.quiz.create({
      data: {
        title,
        description: description || (questions ? JSON.stringify(questions) : null),
        embedUrl: '',
        formUrl: '',
        createdBy: userId,
        courseId,
      },
    });

    return NextResponse.json({ success: true, quiz }, { status: 201 });
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('POST /api/lecturer/quizzes error');
    return NextResponse.json(
      { error: 'Failed to create quiz' },
      { status: 500 }
    );
  }
}
