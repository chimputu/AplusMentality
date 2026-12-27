// app/api/courses/[id]/resources/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { prisma } from '@/lib/prisma';
import {
  courseResourceSourceLabel,
  validateCourseResourceInput,
  type CourseResourceSource,
} from '@/lib/course-resources';

type RouteContext = { params: Promise<{ id: string }> };

// GET — list legal resources for a course.
// Students and public callers see APPROVED resources ONLY.
// Admins, super admins, and the course's assigned lecturer/tutor see PROPOSED, APPROVED, and REJECTED.
export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id: courseId } = await context.params;
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, code: true, title: true, isPublished: true },
    });
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const auth = await getAuthUser();
    let canManage = false;
    if (auth) {
      const access = await checkCourseManageAccess(auth, courseId);
      canManage = access.allowed;
    }

    const resources = await prisma.courseResource.findMany({
      where: {
        courseId,
        ...(canManage ? {} : { status: 'APPROVED' }),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json({
      course,
      canManage,
      resources: resources.map((r) => ({
        ...r,
        sourceLabel: courseResourceSourceLabel(r.source),
      })),
    });
  } catch (error) {
    console.error('[courses/[id]/resources GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to load course resources' },
      { status: 500 },
    );
  }
}

// POST — add a legal resource or lecturer notes to a course.
// Only ADMIN, SUPER_ADMIN, or the course's assigned lecturer/tutor may add resources.
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id: courseId } = await context.params;
    const access = await checkCourseManageAccess(auth, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason === 'not_found' ? 'Course not found' : 'Forbidden' },
        { status: access.reason === 'not_found' ? 404 : 403 },
      );
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const validation = validateCourseResourceInput(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const source = body.source as CourseResourceSource;
    const url = String(body.url).trim();
    const approveImmediately = body.status === 'APPROVED';

    const created = await prisma.courseResource.upsert({
      where: { courseId_url: { courseId, url } },
      update: {
        source,
        title: String(body.title).trim(),
        authors: body.authors ? String(body.authors).trim() : null,
        downloadPdfUrl: body.downloadPdfUrl ? String(body.downloadPdfUrl).trim() : null,
        license: String(body.license).trim(),
        attribution: body.attribution ? String(body.attribution).trim() : null,
        notes: body.notes ? String(body.notes).trim().slice(0, 1000) : null,
        permissionConfirmed: body.permissionConfirmed === true,
        status: approveImmediately ? 'APPROVED' : 'PROPOSED',
        reviewedById: approveImmediately ? auth.user.clerkId : null,
        reviewedAt: approveImmediately ? new Date() : null,
      },
      create: {
        courseId,
        bookId: typeof body.bookId === 'string' && body.bookId.trim() ? body.bookId.trim() : null,
        source,
        title: String(body.title).trim(),
        authors: body.authors ? String(body.authors).trim() : null,
        url,
        downloadPdfUrl: body.downloadPdfUrl ? String(body.downloadPdfUrl).trim() : null,
        license: String(body.license).trim(),
        attribution: body.attribution ? String(body.attribution).trim() : null,
        notes: body.notes ? String(body.notes).trim().slice(0, 1000) : null,
        permissionConfirmed: body.permissionConfirmed === true,
        status: approveImmediately ? 'APPROVED' : 'PROPOSED',
        proposedById: auth.user.clerkId,
        reviewedById: approveImmediately ? auth.user.clerkId : null,
        reviewedAt: approveImmediately ? new Date() : null,
      },
    });

    return NextResponse.json(
      {
        resource: {
          ...created,
          sourceLabel: courseResourceSourceLabel(created.source),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('[courses/[id]/resources POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to save course resource' },
      { status: 500 },
    );
  }
}
