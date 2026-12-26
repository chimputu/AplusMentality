import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { recordActivityLog } from '@/lib/audit-logger';

const enrollSchema = z
  .object({
    courseId: z.string().trim().min(1),
    userIds: z.array(z.string().trim().min(1)).min(1).max(200), // User.clerkId values
    status: z.enum(['ACTIVE', 'CARRIED', 'COMPLETED', 'DROPPED']).default('CARRIED'),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .strict();

// GET — list enrollments for a course or student (institution-scoped for ADMIN)
export async function GET(req: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const courseId = req.nextUrl.searchParams.get('courseId');
  const userId = req.nextUrl.searchParams.get('userId');
  const status = req.nextUrl.searchParams.get('status');

  const where: Record<string, unknown> = {};
  if (courseId) where.courseId = courseId;
  if (userId) where.userId = userId;
  if (status && ['ACTIVE', 'CARRIED', 'COMPLETED', 'DROPPED'].includes(status)) {
    where.status = status;
  }

  if (auth.role === 'ADMIN') {
    if (!auth.user.institutionId) return NextResponse.json([]);
    where.course = { programme: { institutionId: auth.user.institutionId } };
  }

  const enrollments = await prisma.enrollment.findMany({
    where,
    orderBy: { enrolledAt: 'desc' },
    take: 500,
    include: {
      course: { select: { id: true, code: true, title: true } },
      user: { select: { clerkId: true, name: true, email: true, year: true, period: true } },
    },
  });

  return NextResponse.json(enrollments);
}

// POST — enrol one or more students into a course (including CARRIED courses)
export async function POST(req: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid enrolment payload', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const { courseId, userIds, status, notes } = parsed.data;
  const access = await checkCourseManageAccess(auth, courseId);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'not_found' ? 'Course not found' : 'Forbidden' },
      { status: access.reason === 'not_found' ? 404 : 403 },
    );
  }

  // Only enrol students who exist and belong to the same institution as the course
  const uniqueUserIds = Array.from(new Set(userIds));
  const eligibleUsers = await prisma.user.findMany({
    where: {
      clerkId: { in: uniqueUserIds },
      ...(access.institutionId ? { institutionId: access.institutionId } : {}),
    },
    select: { clerkId: true },
  });

  const eligibleSet = new Set(eligibleUsers.map((u) => u.clerkId));
  const skipped = uniqueUserIds.filter((id) => !eligibleSet.has(id));
  const source = status === 'CARRIED' ? 'ADMIN_CARRIED' : 'MANUAL';

  const results = await prisma.$transaction(
    eligibleUsers.map((u) =>
      prisma.enrollment.upsert({
        where: { courseId_userId: { courseId, userId: u.clerkId } },
        create: {
          courseId,
          userId: u.clerkId,
          status,
          source,
          notes: notes || null,
          enrolledBy: auth.user.id,
        },
        update: {
          status,
          source,
          notes: notes !== undefined ? notes || null : undefined,
          enrolledBy: auth.user.id,
        },
      }),
    ),
  );

  void recordActivityLog({
    userId: auth.user.id,
    universityId: access.institutionId,
    userRole: auth.role,
    category: 'ADMIN_ACTION',
    action: `Enrolled ${results.length} student(s) in course ${courseId} with status ${status}`,
    request: req,
    resourceType: 'Enrollment',
    resourceId: courseId,
    metadata: { status, enrolledCount: results.length, skippedCount: skipped.length },
  });

  return NextResponse.json(
    { enrolledCount: results.length, skipped, status },
    { status: 201 },
  );
}

// DELETE — remove an enrollment by ?id=
export async function DELETE(req: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Enrollment id is required' }, { status: 400 });
  }

  const existing = await prisma.enrollment.findUnique({
    where: { id },
    select: { id: true, courseId: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Enrollment not found' }, { status: 404 });
  }

  const access = await checkCourseManageAccess(auth, existing.courseId);
  if (!access.allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await prisma.enrollment.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
