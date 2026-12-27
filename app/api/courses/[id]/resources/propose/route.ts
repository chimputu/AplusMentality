// app/api/courses/[id]/resources/propose/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { prisma } from '@/lib/prisma';
import { proposeResourcesForCourse } from '@/lib/course-resources';

type RouteContext = { params: Promise<{ id: string }> };

// POST — generate PROPOSED legal resource matches for a single course.
// Existing links (PROPOSED, APPROVED, or REJECTED) are never overwritten.
export async function POST(_req: NextRequest, context: RouteContext) {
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

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        code: true,
        title: true,
        description: true,
        category: true,
        programme: { select: { name: true, code: true } },
      },
    });
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const [books, existing] = await Promise.all([
      prisma.book.findMany({
        where: {
          isCurated: true,
          isHidden: false,
          source: { in: ['openstax', 'open_textbook_library'] },
        },
        select: {
          id: true,
          source: true,
          title: true,
          authors: true,
          subjects: true,
          readUrl: true,
          downloadPdfUrl: true,
          license: true,
          attribution: true,
          isHidden: true,
        },
      }),
      prisma.courseResource.findMany({
        where: { courseId },
        select: { url: true },
      }),
    ]);

    const existingUrls = new Set(existing.map((e) => e.url));
    const candidates = proposeResourcesForCourse(course, books).filter(
      (c) => !existingUrls.has(c.url),
    );

    if (candidates.length === 0) {
      return NextResponse.json({ created: 0, proposals: [] });
    }

    await prisma.courseResource.createMany({
      data: candidates.map((c) => ({
        courseId: c.courseId,
        bookId: c.bookId,
        source: c.source,
        title: c.title,
        authors: c.authors,
        url: c.url,
        downloadPdfUrl: c.downloadPdfUrl,
        license: c.license,
        attribution: c.attribution,
        matchReason: c.matchReason,
        status: 'PROPOSED',
        permissionConfirmed: true,
        proposedById: auth.user.clerkId,
      })),
      skipDuplicates: true,
    });

    return NextResponse.json({
      created: candidates.length,
      proposals: candidates,
    });
  } catch (error) {
    console.error('[courses/[id]/resources/propose POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to propose course resources' },
      { status: 500 },
    );
  }
}
