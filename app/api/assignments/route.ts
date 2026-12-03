import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import {
  buildCourseResourceScopeWhereFromUser,
  isResourceInFullScopeFromUser,
  isUserAuthorizedForCourse,
} from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const assignmentMutationSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10000).nullable().optional(),
  embedUrl: z.string().max(2048).optional(),
  formUrl: z.string().max(2048).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  maxScore: z.coerce.number().int().min(0).max(10000).nullable().optional(),
  fileUrl: z.string().max(2048).nullable().optional(),
  contentType: z.string().max(255).nullable().optional(),
  isPublished: z.boolean().optional(),
  courseId: z.string().nullable().optional(),
}).strict().refine((data) => Object.keys(data).some((key) => key !== 'id'));

async function getAssignmentAuthorizationError(
  id: string,
  auth: NonNullable<Awaited<ReturnType<typeof getAuthUser>>>,
) {
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      id: true,
      course: {
        select: {
          id: true,
          year: true,
          period: true,
          tutorId: true,
          createdBy: true,
          programme: { select: { institutionId: true } },
        },
      },
    },
  });
  if (!assignment) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
  if (!isResourceInFullScopeFromUser(auth.user, assignment.course)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }
  if ((auth.role === 'TUTOR' || auth.role === 'LECTURER') &&
      !await isUserAuthorizedForCourse(auth.user, assignment.course)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);

    const courseId = searchParams.get('courseId');

    const institutionId =
        searchParams.get('institutionId') || searchParams.get('institution');

    const universityId =
        searchParams.get('universityId') || searchParams.get('university');

    const where: any = {};
    const conditions: unknown[] = [];

    if (courseId) conditions.push({ courseId });

    if (auth.role === 'STUDENT') {
      conditions.push({ OR: [{ isPublished: true }, { isPreview: true }] });
    }

    if (institutionId) {
      conditions.push({ course: { programme: { institutionId } } });
    } else if (universityId) {
      conditions.push({ course: { programme: { institutionId: universityId } } });
    }

    // Apply academic scope filtering based on user's institution, year, and period
    const scopeWhere = buildCourseResourceScopeWhereFromUser(auth.user);
    if (Object.keys(scopeWhere).length > 0) conditions.push(scopeWhere);
    if (conditions.length > 0) where.AND = conditions;

    const assignments = await prisma.assignment.findMany({
      where,
      include: {
        creator: {
          select: { name: true, email: true },
        },
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            year: true,
            period: true,
            tutorId: true,
            createdBy: true,
            programme: {
              select: {
                id: true,
                name: true,
                institutionId: true,
                institution: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    shortName: true,
                  },
                },
              },
            },
          },
        },
        submissions: {
          ...(auth.role === 'STUDENT' && { where: { userId: auth.user.clerkId } }),
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (auth.role === 'TUTOR' || auth.role === 'LECTURER') {
      const authorizedAssignments = await Promise.all(assignments.map(async (assignment) => (
        await isUserAuthorizedForCourse(auth.user, assignment.course) ? assignment : null
      )));
      return NextResponse.json(authorizedAssignments.filter(Boolean));
    }

    return NextResponse.json(assignments);
  } catch (error: any) {
    console.error('[assignments GET] Error:', error);
    console.error('[assignments GET] Error details:', {
      message: error?.message,
      code: error?.code,
      meta: error?.meta,
      stack: error?.stack?.split('\n').slice(0, 3).join('\n'),
    });
    return NextResponse.json(
        {
          error: 'Failed to fetch assignments',
          details: process.env.NODE_ENV === 'development' ? error?.message : undefined,
        },
        { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
   try {
     const auth = await getAuthUser(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
     if (!auth) {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
     }
     const userId = auth.userId;
    const body = await req.json();

    const {
      title,
      description,
      embedUrl,
      formUrl,
      dueDate,
      maxScore,
      fileUrl,
      contentType,
      courseId,
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    if (!courseId) {
      return NextResponse.json({ error: 'Course is required' }, { status: 400 });
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, year: true, period: true, tutorId: true, createdBy: true, programme: { select: { institutionId: true } } },
    });

    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    // SECURITY: Verify the user is authorized for this course (scope + assignment)
    if (!await isUserAuthorizedForCourse(auth.user, course)) {
      return NextResponse.json(
        { error: 'You are not authorized to create assignments for this course' },
        { status: 403 }
      );
    }

    const assignment = await prisma.assignment.create({
      data: {
        title,
        description: description || null,
        embedUrl: embedUrl || '',
        formUrl: formUrl || embedUrl || '',
        dueDate: dueDate ? new Date(dueDate) : null,
        maxScore: maxScore ? parseInt(String(maxScore)) : null,
        fileUrl: fileUrl || null,
        contentType: contentType || 'google_form',
        courseId,
        createdBy: userId,
        isPublished: true,
      },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json(assignment, { status: 201 });
  } catch (error) {
    console.error('[assignments POST] Error:', error);
    return NextResponse.json(
        { error: 'Failed to create assignment' },
        { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthUser(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = assignmentMutationSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid assignment update' }, { status: 400 });
    const { id, ...data } = parsed.data;
    const authorizationError = await getAssignmentAuthorizationError(id, auth);
    if (authorizationError) return authorizationError;

    if (data.courseId !== undefined) {
      if (data.courseId === null && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'Assignment must remain linked to an institution course' }, { status: 403 });
      }
      if (data.courseId !== null) {
        const course = await prisma.course.findUnique({
          where: { id: data.courseId },
          select: {
            id: true,
            year: true,
            period: true,
            tutorId: true,
            createdBy: true,
            programme: { select: { institutionId: true } },
          },
        });
        if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });
        if (!await isUserAuthorizedForCourse(auth.user, course)) {
          return NextResponse.json({ error: 'Access denied' }, { status: 403 });
        }
      }
    }

    const updated = await prisma.assignment.updateMany({
      where: {
        id,
        ...(auth.role === 'ADMIN' && {
          course: { programme: { institutionId: auth.user.institutionId! } },
        }),
      },
      data,
    });
    if (updated.count === 0) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
    const assignment = await prisma.assignment.findUnique({ where: { id } });

    return NextResponse.json(assignment);
  } catch (error: any) {
    console.error('[assignments PUT] Error:', error);

    if (error.code === 'P2025') {
      return NextResponse.json(
          { error: 'Assignment not found' },
          { status: 404 }
      );
    }

    return NextResponse.json(
        { error: 'Failed to update assignment' },
        { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthUser(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Assignment ID is required' }, { status: 400 });

    const authorizationError = await getAssignmentAuthorizationError(id, auth);
    if (authorizationError) return authorizationError;

    const deleted = await prisma.assignment.deleteMany({
      where: {
        id,
        ...(auth.role === 'ADMIN' && {
          course: { programme: { institutionId: auth.user.institutionId! } },
        }),
      },
    });
    if (deleted.count === 0) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });

    return NextResponse.json({ message: 'Assignment deleted successfully' });
  } catch (error: any) {
    console.error('[assignments DELETE] Error:', error);

    if (error.code === 'P2025') {
      return NextResponse.json(
          { error: 'Assignment not found' },
          { status: 404 }
      );
    }

    return NextResponse.json(
        { error: 'Failed to delete assignment' },
        { status: 500 }
    );
  }
}