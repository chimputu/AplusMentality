import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { isResourceInFullScopeFromUser, isUserAuthorizedForCourse } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const assignmentUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10000).nullable().optional(),
  embedUrl: z.string().max(2048).optional(),
  formUrl: z.string().max(2048).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  maxScore: z.coerce.number().int().min(0).max(10000).nullable().optional(),
  fileUrl: z.string().max(2048).nullable().optional(),
  contentType: z.string().max(255).nullable().optional(),
  courseId: z.string().nullable().optional(),
  isPublished: z.boolean().optional(),
  isPreview: z.boolean().optional(),
}).strict().refine((data) => Object.keys(data).length > 0);

async function getScopedAssignmentError(
  id: string,
  user: NonNullable<Parameters<typeof isResourceInFullScopeFromUser>[0]>,
): Promise<NextResponse | null> {
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      id: true,
      course: {
        select: {
          year: true,
          period: true,
          programme: { select: { institutionId: true } },
        },
      },
    },
  });

  if (!assignment) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
  if (!isResourceInFullScopeFromUser(user, assignment.course)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  return null;
}

// GET - Get a single assignment
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;  // ✅ Await

    const assignment = await prisma.assignment.findUnique({
      where: { id },
      include: {
        creator: {
          select: { name: true, email: true },
        },
        course: {
          select: {
            id: true,
            year: true,
            period: true,
            tutorId: true,
            createdBy: true,
            programme: {
              select: { institutionId: true },
            },
          },
        },
        submissions: {
          ...(auth.role === 'STUDENT' && { where: { userId: auth.user.clerkId } }),
          include: {
            user: {
              select: { name: true, email: true },
            },
          },
        },
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }

    // IDOR protection: verify the user has access to this assignment's course
    if (!isResourceInFullScopeFromUser(auth.user, assignment.course)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    if (auth.role === 'STUDENT' && !assignment.isPublished && !assignment.isPreview) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
    }

    if ((auth.role === 'TUTOR' || auth.role === 'LECTURER') &&
        !await isUserAuthorizedForCourse(auth.user, assignment.course)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    return NextResponse.json(assignment);
  } catch (error) {
    console.error('Error fetching assignment:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assignment' },
      { status: 500 }
    );
  }
}

// PUT - Update an assignment
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;  // ✅ Await
    const scopeError = await getScopedAssignmentError(id, auth.user);
    if (scopeError) return scopeError;

    const parsed = assignmentUpdateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid assignment update' }, { status: 400 });
    }

    if (parsed.data.courseId !== undefined) {
      if (parsed.data.courseId === null && auth.role !== 'SUPER_ADMIN') {
        return NextResponse.json({ error: 'Assignment must remain linked to an institution course' }, { status: 403 });
      }
      if (parsed.data.courseId !== null) {
        const targetCourse = await prisma.course.findUnique({
          where: { id: parsed.data.courseId },
          select: {
            year: true,
            period: true,
            programme: { select: { institutionId: true } },
          },
        });
        if (!targetCourse) {
          return NextResponse.json({ error: 'Course not found' }, { status: 404 });
        }
        if (!isResourceInFullScopeFromUser(auth.user, targetCourse)) {
          return NextResponse.json({ error: 'Access denied' }, { status: 403 });
        }
      }
    }

    const assignment = await prisma.assignment.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json(assignment);
  } catch (error: any) {
    console.error('Error updating assignment:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update assignment' },
      { status: 500 }
    );
  }
}

// DELETE - Delete an assignment
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;  // ✅ Await
    const scopeError = await getScopedAssignmentError(id, auth.user);
    if (scopeError) return scopeError;

    await prisma.assignment.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'Assignment deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting assignment:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete assignment' },
      { status: 500 }
    );
  }
}