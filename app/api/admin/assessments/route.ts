// app/api/admin/assessments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';

const MANAGE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'TUTOR', 'LECTURER'];

// GET — list assessments scoped to admin's institution or tutor's assigned courses
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const mode = searchParams.get('mode');
    const courseId = searchParams.get('courseId');

    const where: Record<string, unknown> = {};
    if (type) where.type = type;
    if (mode) where.mode = mode;
    if (courseId) where.courseId = courseId;

    if (auth.role === 'ADMIN') {
      if (!auth.user.institutionId) {
        return NextResponse.json([]);
      }
      where.course = { programme: { institutionId: auth.user.institutionId } };
    } else if (auth.role === 'TUTOR' || auth.role === 'LECTURER') {
      const tutor = await prisma.tutor.findFirst({
        where: { userId: auth.user.id, isActive: true },
        select: { id: true },
      });
      if (!tutor) {
        return NextResponse.json([]);
      }
      where.course = {
        tutorId: tutor.id,
        ...(auth.user.institutionId ? { programme: { institutionId: auth.user.institutionId } } : {}),
      };
    }

    const assessments = await prisma.assessment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
        _count: {
          select: {
            attempts: true,
            formResponses: true,
            questions: true,
          },
        },
      },
    });

    return NextResponse.json(assessments);
  } catch (error) {
    console.error('[admin/assessments GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assessments' },
      { status: 500 }
    );
  }
}

// POST — create a new assessment (admins in institution or assigned tutors)
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    const {
      title,
      description,
      type,
      mode,
      courseId,
      embedUrl,
      formUrl,
      fileUrl,
      contentType,
      timeLimit,
      openAt,
      closeAt,
      maxGrade,
      passingScore,
      attemptsMax,
      attemptCooldownHrs,
      keepBestScore,
      shuffleQs,
      showAnswersAfter,
      proctored,
      maxTabSwitches,
      requireFullscreen,
      disableCopyPaste,
      requireCamera,
      dueDate,
      isPublished,
      questions,
    } = body;

    if (!title || !type || !mode || !courseId) {
      return NextResponse.json(
        { error: 'Title, type, mode, and courseId are required' },
        { status: 400 }
      );
    }

    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error:
            access.reason === 'not_found'
              ? 'Course not found'
              : 'You can only create assessments for courses you manage',
        },
        { status: access.reason === 'not_found' ? 404 : 403 }
      );
    }

    const assessment = await prisma.assessment.create({
      data: {
        title,
        description,
        type,
        mode,
        courseId,
        embedUrl,
        formUrl,
        fileUrl,
        contentType,
        timeLimit,
        openAt: openAt ? new Date(openAt) : null,
        closeAt: closeAt ? new Date(closeAt) : null,
        maxGrade: maxGrade ?? 100,
        passingScore: passingScore ?? 50,
        attemptsMax: attemptsMax ?? 1,
        attemptCooldownHrs: attemptCooldownHrs ?? 0,
        keepBestScore: keepBestScore ?? true,
        shuffleQs: shuffleQs ?? false,
        showAnswersAfter: showAnswersAfter ?? 'IMMEDIATELY',
        proctored: proctored ?? false,
        maxTabSwitches: maxTabSwitches ?? 3,
        requireFullscreen: requireFullscreen ?? false,
        disableCopyPaste: disableCopyPaste ?? true,
        requireCamera: requireCamera ?? false,
        dueDate: dueDate ? new Date(dueDate) : null,
        isPublished: isPublished ?? false,
        createdBy: auth.userId,
        questions: questions && questions.length > 0 ? {
          create: questions.map((q: Record<string, unknown>, index: number) => ({
            order: q.order ?? index + 1,
            type: q.type,
            prompt: q.prompt,
            imageUrl: q.imageUrl,
            options: q.options,
            correctId: q.correctId,
            correctText: q.correctText,
            points: q.points ?? 1,
            explanation: q.explanation,
          })),
        } : undefined,
      },
      include: {
        questions: { orderBy: { order: 'asc' } },
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json(assessment, { status: 201 });
  } catch (error: unknown) {
    console.error('[admin/assessments POST] Error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to create assessment' },
      { status: 500 }
    );
  }
}
