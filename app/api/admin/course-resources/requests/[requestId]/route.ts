// app/api/admin/course-resources/requests/[requestId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ requestId: string }> };

const VALID_STATUSES = ['OPEN', 'FULFILLED', 'DISMISSED'] as const;

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { requestId } = await context.params;
    const existing = await prisma.courseResourceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, courseId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const access = await checkCourseManageAccess(auth, existing.courseId);
    if (!access.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const status = String(body.status ?? '');
    if (!(VALID_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status. Must be OPEN, FULFILLED, or DISMISSED.' },
        { status: 400 },
      );
    }

    const updated = await prisma.courseResourceRequest.update({
      where: { id: requestId },
      data: {
        status: status as (typeof VALID_STATUSES)[number],
        resolvedById: status === 'OPEN' ? null : auth.user.clerkId,
        resolvedAt: status === 'OPEN' ? null : new Date(),
        resolutionNote:
          typeof body.resolutionNote === 'string'
            ? body.resolutionNote.trim().slice(0, 1000) || null
            : null,
      },
    });

    return NextResponse.json({ request: updated });
  } catch (error) {
    console.error('[admin/course-resources/requests/[requestId] PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update resource request' },
      { status: 500 },
    );
  }
}
