// app/api/admin/course-resources/coverage/route.ts
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  courseResourceSourceLabel,
  proposeResourcesForCourse,
} from '@/lib/course-resources';

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];

function courseWhereForAdmin(role: string, institutionId: string | null) {
  if (role === 'SUPER_ADMIN') return {};
  if (!institutionId) return { id: '__none__' };
  return { programme: { institutionId } };
}

// GET — coverage report across all courses in scope:
//   - withApproved: courses with >= 1 APPROVED legal resource
//   - awaitingApproval: courses with 0 APPROVED but >= 1 PROPOSED resource
//   - empty: courses with neither APPROVED nor PROPOSED resources
export async function GET() {
  try {
    const auth = await getAuthUser(ADMIN_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const where = courseWhereForAdmin(auth.role, auth.user.institutionId);

    const [courses, openRequests] = await Promise.all([
      prisma.course.findMany({
        where,
        select: {
          id: true,
          code: true,
          title: true,
          category: true,
          isPublished: true,
          programme: { select: { id: true, name: true, code: true } },
          courseResources: {
            orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          },
          resourceRequests: {
            where: { status: 'OPEN' },
            select: { id: true },
          },
        },
        orderBy: [{ code: 'asc' }],
      }),
      prisma.courseResourceRequest.findMany({
        where: {
          status: 'OPEN',
          course: where,
        },
        include: {
          course: { select: { id: true, code: true, title: true } },
          user: { select: { firstName: true, lastName: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    let withApproved = 0;
    let awaitingApproval = 0;
    let empty = 0;

    const courseRows = courses.map((course) => {
      const approvedCount = course.courseResources.filter((r) => r.status === 'APPROVED').length;
      const proposedCount = course.courseResources.filter((r) => r.status === 'PROPOSED').length;
      const rejectedCount = course.courseResources.filter((r) => r.status === 'REJECTED').length;

      let coverageStatus: 'WITH_RESOURCES' | 'AWAITING_APPROVAL' | 'EMPTY';
      if (approvedCount > 0) {
        coverageStatus = 'WITH_RESOURCES';
        withApproved += 1;
      } else if (proposedCount > 0) {
        coverageStatus = 'AWAITING_APPROVAL';
        awaitingApproval += 1;
      } else {
        coverageStatus = 'EMPTY';
        empty += 1;
      }

      return {
        id: course.id,
        code: course.code,
        title: course.title,
        category: course.category,
        isPublished: course.isPublished,
        programme: course.programme,
        coverageStatus,
        counts: {
          approved: approvedCount,
          proposed: proposedCount,
          rejected: rejectedCount,
          openRequests: course.resourceRequests.length,
        },
        resources: course.courseResources.map((r) => ({
          ...r,
          sourceLabel: courseResourceSourceLabel(r.source),
        })),
      };
    });

    return NextResponse.json({
      summary: {
        totalCourses: courses.length,
        withApproved,
        awaitingApproval,
        empty,
        openRequests: openRequests.length,
      },
      courses: courseRows,
      openRequests: openRequests.map((reqItem) => ({
        id: reqItem.id,
        courseId: reqItem.courseId,
        course: reqItem.course,
        topic: reqItem.topic,
        details: reqItem.details,
        status: reqItem.status,
        createdAt: reqItem.createdAt,
        requesterName:
          reqItem.user.name ||
          [reqItem.user.firstName, reqItem.user.lastName].filter(Boolean).join(' ') ||
          'Student',
      })),
    });
  } catch (error) {
    console.error('[admin/course-resources/coverage GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to load coverage report' },
      { status: 500 },
    );
  }
}

// POST — run proposal matcher across all courses in admin's scope.
// Inserts PROPOSED rows only; never approves automatically.
export async function POST() {
  try {
    const auth = await getAuthUser(ADMIN_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const where = courseWhereForAdmin(auth.role, auth.user.institutionId);

    const [courses, books] = await Promise.all([
      prisma.course.findMany({
        where,
        select: {
          id: true,
          code: true,
          title: true,
          description: true,
          category: true,
          programme: { select: { name: true, code: true } },
          courseResources: { select: { url: true } },
        },
      }),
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
    ]);

    const toInsert = [];
    for (const course of courses) {
      const existingUrls = new Set(course.courseResources.map((r) => r.url));
      const proposed = proposeResourcesForCourse(course, books).filter(
        (p) => !existingUrls.has(p.url),
      );
      for (const p of proposed) {
        toInsert.push({
          courseId: p.courseId,
          bookId: p.bookId,
          source: p.source,
          title: p.title,
          authors: p.authors,
          url: p.url,
          downloadPdfUrl: p.downloadPdfUrl,
          license: p.license,
          attribution: p.attribution,
          matchReason: p.matchReason,
          status: 'PROPOSED' as const,
          permissionConfirmed: true,
          proposedById: auth.user.clerkId,
        });
      }
    }

    if (toInsert.length > 0) {
      await prisma.courseResource.createMany({
        data: toInsert,
        skipDuplicates: true,
      });
    }

    return NextResponse.json({
      scannedCourses: courses.length,
      proposedCreated: toInsert.length,
    });
  } catch (error) {
    console.error('[admin/course-resources/coverage POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to propose matches' },
      { status: 500 },
    );
  }
}
