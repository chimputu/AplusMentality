// app/api/courses/[id]/resources/[resourceId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { prisma } from '@/lib/prisma';
import { courseResourceSourceLabel } from '@/lib/course-resources';

type RouteContext = { params: Promise<{ id: string; resourceId: string }> };

const VALID_STATUSES = ['PROPOSED', 'APPROVED', 'REJECTED'] as const;

// PATCH — approve, reject, or add a review note to a course resource.
export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id: courseId, resourceId } = await context.params;
    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason === 'not_found' ? 'Course not found' : 'Forbidden' },
        { status: access.reason === 'not_found' ? 404 : 403 },
      );
    }

    const existing = await prisma.courseResource.findFirst({
      where: { id: resourceId, courseId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const nextStatus = body.status;
    if (
      nextStatus !== undefined &&
      !(VALID_STATUSES as readonly string[]).includes(String(nextStatus))
    ) {
      return NextResponse.json(
        { error: 'Invalid status. Must be PROPOSED, APPROVED, or REJECTED.' },
        { status: 400 },
      );
    }

    // Lecturer notes cannot be approved without explicit permission confirmation.
    const nextPermissionConfirmed =
      typeof body.permissionConfirmed === 'boolean'
        ? body.permissionConfirmed
        : existing.permissionConfirmed;
    if (
      nextStatus === 'APPROVED' &&
      existing.source === 'lecturer_notes' &&
      !nextPermissionConfirmed
    ) {
      return NextResponse.json(
        {
          error:
            'Confirm sharing permission before approving lecturer notes.',
        },
        { status: 400 },
      );
    }

    const updated = await prisma.courseResource.update({
      where: { id: existing.id },
      data: {
        ...(nextStatus !== undefined
          ? {
              status: nextStatus as (typeof VALID_STATUSES)[number],
              reviewedById: auth.user.clerkId,
              reviewedAt: new Date(),
            }
          : {}),
        ...(typeof body.reviewNote === 'string'
          ? { reviewNote: body.reviewNote.trim().slice(0, 1000) || null }
          : {}),
        ...(typeof body.license === 'string' && body.license.trim().length >= 2
          ? { license: body.license.trim() }
          : {}),
        ...(typeof body.permissionConfirmed === 'boolean'
          ? { permissionConfirmed: body.permissionConfirmed }
          : {}),
      },
    });

    return NextResponse.json({
      resource: {
        ...updated,
        sourceLabel: courseResourceSourceLabel(updated.source),
      },
    });
  } catch (error) {
    console.error('[courses/[id]/resources/[resourceId] PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update course resource' },
      { status: 500 },
    );
  }
}

// DELETE — remove a resource link from a course.
export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id: courseId, resourceId } = await context.params;
    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason === 'not_found' ? 'Course not found' : 'Forbidden' },
        { status: access.reason === 'not_found' ? 404 : 403 },
      );
    }

    const existing = await prisma.courseResource.findFirst({
      where: { id: resourceId, courseId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    await prisma.courseResource.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('[courses/[id]/resources/[resourceId] DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Failed to delete course resource' },
      { status: 500 },
    );
  }
}
