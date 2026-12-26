// app/api/lessons/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkModuleManageAccess, checkLessonManageAccess } from '@/lib/auth/course-access';
import { recordActivityLog } from '@/lib/audit-logger';

function normalizeMeetingUrl(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, error: 'Meeting URL must be a string' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Meeting URL must start with https:// or http://' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Please enter a valid meeting URL (e.g. https://meet.google.com/...)' };
  }
}

// GET - List lessons (all, or filtered by module)
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const moduleId = searchParams.get('moduleId');
    const universityId = searchParams.get('university');

    const isSuperAdmin = auth.role === 'SUPER_ADMIN';
    const isAdmin = auth.role === 'ADMIN';
    const isStudent = auth.role === 'STUDENT';

    const courseWhere: Record<string, unknown> = {};
    if (isSuperAdmin) {
      if (universityId) {
        courseWhere.programme = { institutionId: universityId };
      }
    } else if (auth.user.institutionId) {
      courseWhere.programme = { institutionId: auth.user.institutionId };
    } else {
      // Fail closed for non-SUPER_ADMIN users without an institution scope
      return NextResponse.json([]);
    }

    if (isStudent) {
      courseWhere.enrollments = { some: { userId: auth.userId } };
    } else if (!isAdmin && !isSuperAdmin) {
      // Tutors/lecturers only see published courses in their institution
      courseWhere.isPublished = true;
    }

    const where: Record<string, unknown> = {
      module: { course: courseWhere },
    };
    if (moduleId) where.moduleId = moduleId;

    const lessons = await prisma.lesson.findMany({
      where,
      include: {
        module: {
          include: {
            course: {
              include: {
                programme: { include: { institution: true } },
              },
            },
          },
        },
        video: true,
        slides: true,
        quiz: true,
      },
      orderBy: moduleId ? { order: 'asc' } : { createdAt: 'desc' },
    });

    return NextResponse.json(lessons);
  } catch (error) {
    console.error('[lessons GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch lessons' },
      { status: 500 }
    );
  }
}

// POST - Create a new lesson
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'TUTOR', 'LECTURER']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      title,
      description,
      order,
      moduleId,
      videoId,
      slidesId,
      quizId,
      meetingUrl,
    } = body;

    if (!title || !moduleId) {
      return NextResponse.json(
        { error: 'Title and module ID are required' },
        { status: 400 }
      );
    }

    const normalizedMeetingUrl = normalizeMeetingUrl(meetingUrl);
    if (!normalizedMeetingUrl.ok) {
      return NextResponse.json({ error: normalizedMeetingUrl.error }, { status: 400 });
    }

    const access = await checkModuleManageAccess(auth, moduleId);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Module not found'
              : 'You can only add lessons to courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    const lesson = await prisma.lesson.create({
      data: {
        title,
        description: description || null,
        order: order || 0,
        moduleId,
        videoId: videoId || null,
        slidesId: slidesId || null,
        quizId: quizId || null,
        meetingUrl: normalizedMeetingUrl.value,
      },
      include: {
        video: true,
        slides: true,
        quiz: true,
      },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Created lesson "${lesson.title}"`,
      request: req,
      resourceType: 'Lesson',
      resourceId: lesson.id,
      metadata: { courseId: access.courseId, moduleId },
    });

    return NextResponse.json(lesson, { status: 201 });
  } catch (error: unknown) {
    console.error('[lessons POST] Error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to create lesson' },
      { status: 500 }
    );
  }
}

// PUT - Update a lesson
export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'TUTOR', 'LECTURER']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      title,
      description,
      order,
      videoId,
      slidesId,
      quizId,
      meetingUrl,
    } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Lesson ID is required' },
        { status: 400 }
      );
    }

    const normalizedMeetingUrl = normalizeMeetingUrl(meetingUrl);
    if (!normalizedMeetingUrl.ok) {
      return NextResponse.json({ error: normalizedMeetingUrl.error }, { status: 400 });
    }

    const access = await checkLessonManageAccess(auth, id);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Lesson not found'
              : 'You can only edit lessons in courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    const lesson = await prisma.lesson.update({
      where: { id },
      data: {
        title,
        description,
        order,
        videoId: videoId || null,
        slidesId: slidesId || null,
        quizId: quizId || null,
        ...(meetingUrl !== undefined ? { meetingUrl: normalizedMeetingUrl.value } : {}),
      },
      include: {
        video: true,
        slides: true,
        quiz: true,
      },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Updated lesson "${lesson.title}"`,
      request: req,
      resourceType: 'Lesson',
      resourceId: lesson.id,
      metadata: { courseId: access.courseId },
    });

    return NextResponse.json(lesson);
  } catch (error: unknown) {
    console.error('[lessons PUT] Error:', error);

    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    }

    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to update lesson' },
      { status: 500 }
    );
  }
}

// DELETE - Delete a lesson
export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'TUTOR', 'LECTURER']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Lesson ID is required' },
        { status: 400 }
      );
    }

    const access = await checkLessonManageAccess(auth, id);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Lesson not found'
              : 'You can only delete lessons in courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    await prisma.lesson.delete({
      where: { id },
    });

    void recordActivityLog({
      userId: auth.user.id,
      universityId: access.institutionId,
      userRole: auth.role,
      category: 'CONTENT_UPLOAD',
      action: `Deleted lesson ${id}`,
      request: req,
      resourceType: 'Lesson',
      resourceId: id,
      metadata: { courseId: access.courseId },
    });

    return NextResponse.json({ message: 'Lesson deleted successfully' });
  } catch (error: unknown) {
    console.error('[lessons DELETE] Error:', error);

    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    }

    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to delete lesson' },
      { status: 500 }
    );
  }
}