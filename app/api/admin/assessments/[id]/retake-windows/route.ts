import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { recordActivityLog } from '@/lib/audit-logger';

const createWindowSchema = z
  .object({
    title: z.string().trim().min(1).max(160).default('Retake window'),
    openAt: z.string().datetime(),
    closeAt: z.string().datetime(),
    extraAttempts: z.number().int().min(1).max(10).default(1),
    studentIds: z.array(z.string().trim().min(1)).max(500).default([]), // User.clerkId values
    appliesToCarried: z.boolean().default(false),
    reason: z.string().trim().max(500).optional().nullable(),
  })
  .strict()
  .refine((d) => new Date(d.openAt).getTime() < new Date(d.closeAt).getTime(), {
    message: 'openAt must be before closeAt',
  })
  .refine((d) => d.appliesToCarried || d.studentIds.length > 0, {
    message: 'Select at least one student or enable appliesToCarried',
  });

async function assertAssessmentManageAccess(
  auth: { role: string; user: { id: string; institutionId: string | null } },
  assessmentId: string,
) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, courseId: true },
  });
  if (!assessment) {
    return { allowed: false as const, reason: 'not_found' as const };
  }
  return checkCourseManageAccess(auth, assessment.courseId);
}

// GET — list group retake windows for an assessment
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  void req;
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const access = await assertAssessmentManageAccess(auth, id);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'not_found' ? 'Assessment not found' : 'Forbidden' },
      { status: access.reason === 'not_found' ? 404 : 403 },
    );
  }

  const windows = await prisma.retakeWindow.findMany({
    where: { assessmentId: id },
    orderBy: { openAt: 'desc' },
  });

  return NextResponse.json(windows);
}

// POST — create a group retake window for an assessment
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const access = await assertAssessmentManageAccess(auth, id);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'not_found' ? 'Assessment not found' : 'Forbidden' },
      { status: access.reason === 'not_found' ? 404 : 403 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createWindowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid retake window', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const data = parsed.data;
  // Filter studentIds to users in the same institution when institution-scoped
  let verifiedStudentIds = Array.from(new Set(data.studentIds));
  if (verifiedStudentIds.length > 0 && access.institutionId) {
    const users = await prisma.user.findMany({
      where: { clerkId: { in: verifiedStudentIds }, institutionId: access.institutionId },
      select: { clerkId: true },
    });
    verifiedStudentIds = users.map((u) => u.clerkId);
  }

  const retakeWindow = await prisma.retakeWindow.create({
    data: {
      assessmentId: id,
      title: data.title,
      openAt: new Date(data.openAt),
      closeAt: new Date(data.closeAt),
      extraAttempts: data.extraAttempts,
      studentIds: verifiedStudentIds,
      appliesToCarried: data.appliesToCarried,
      reason: data.reason || null,
      createdBy: auth.user.id,
    },
  });

  void recordActivityLog({
    userId: auth.user.id,
    universityId: access.institutionId,
    userRole: auth.role,
    category: 'ADMIN_ACTION',
    action: `Opened retake window "${retakeWindow.title}" for assessment ${id}`,
    request: req,
    resourceType: 'RetakeWindow',
    resourceId: retakeWindow.id,
    metadata: {
      assessmentId: id,
      studentCount: verifiedStudentIds.length,
      appliesToCarried: data.appliesToCarried,
      extraAttempts: data.extraAttempts,
    },
  });

  return NextResponse.json(retakeWindow, { status: 201 });
}

// DELETE — remove a retake window by ?windowId=
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const windowId = req.nextUrl.searchParams.get('windowId');
  if (!windowId) {
    return NextResponse.json({ error: 'windowId is required' }, { status: 400 });
  }

  const access = await assertAssessmentManageAccess(auth, id);
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason === 'not_found' ? 'Assessment not found' : 'Forbidden' },
      { status: access.reason === 'not_found' ? 404 : 403 },
    );
  }

  const deleted = await prisma.retakeWindow.deleteMany({
    where: { id: windowId, assessmentId: id },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: 'Retake window not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
