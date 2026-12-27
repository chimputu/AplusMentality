// app/api/student/assessments/[id]/paper-submissions/upload-url/route.ts
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import {
  getStudentCourseEnrollment,
  resolveEffectiveAssessmentWindow,
} from '@/lib/auth/enrollment';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { checkAssessmentWindow } from '@/lib/assessment/window';
import { prisma } from '@/lib/prisma';
import { createPrivateUploadUrl } from '@/lib/materials/storage';
import {
  DEFAULT_ALLOWED_PAPER_TYPES,
  MAX_PAPER_FILES_PER_SUBMISSION,
  MAX_PAPER_SUBMISSIONS_PER_HOUR,
  sanitizePaperFileName,
  validatePaperUploadMeta,
} from '@/lib/assessment/uploaded-paper';
import {
  needsRealName,
  REAL_NAME_ASSESSMENT_MESSAGE,
  REAL_NAME_REQUIRED_CODE,
} from '@/lib/auth/profile-name';

interface RequestedUploadFile {
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
}

// POST — issue short-lived (5m) presigned PUT URLs for direct browser -> private R2 uploads
// so 4.5 MB+ submissions never hit Vercel serverless body size limits.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (needsRealName(auth.user)) {
      return NextResponse.json(
        { error: REAL_NAME_ASSESSMENT_MESSAGE, code: REAL_NAME_REQUIRED_CODE },
        { status: 400 },
      );
    }

    const { id } = await params;
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, programme: { select: { institutionId: true } } } },
        retakeWindows: {
          select: {
            id: true,
            title: true,
            openAt: true,
            closeAt: true,
            extraAttempts: true,
            studentIds: true,
            appliesToCarried: true,
          },
        },
      },
    });

    if (!assessment || assessment.mode !== 'UPLOADED_PAPER') {
      return NextResponse.json({ error: 'Uploaded paper assessment not found' }, { status: 404 });
    }
    if (!assessment.isPublished) {
      return NextResponse.json({ error: 'This assessment is not published yet.' }, { status: 403 });
    }

    assertTenantScope(auth.user, assessment.course?.programme?.institutionId ?? null);

    let enrollmentStatus: 'ACTIVE' | 'CARRIED' | 'COMPLETED' | 'DROPPED' | null = null;
    if (assessment.course?.id) {
      const enrollment = await getStudentCourseEnrollment(auth.userId, assessment.course.id);
      if (!enrollment) {
        return NextResponse.json(
          { error: 'You must be enrolled in this course to submit.' },
          { status: 403 },
        );
      }
      enrollmentStatus = enrollment.status;
    }

    const now = new Date();
    const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
      assessment,
      assessment.retakeWindows,
      { clerkUserId: auth.userId, enrollmentStatus, now },
    );
    const windowCheck = checkAssessmentWindow(effectiveWindow, now, 'start');
    if (!windowCheck.allowed) {
      return NextResponse.json({ error: windowCheck.reason }, { status: 403 });
    }

    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const recentCount = await prisma.paperSubmission.count({
      where: {
        assessmentId: id,
        userId: auth.userId,
        submittedAt: { gte: oneHourAgo },
      },
    });
    if (recentCount >= MAX_PAPER_SUBMISSIONS_PER_HOUR) {
      return NextResponse.json(
        {
          error: `Submission limit reached (${MAX_PAPER_SUBMISSIONS_PER_HOUR} per hour). Please wait before submitting again.`,
        },
        { status: 429 },
      );
    }

    const body = (await req.json()) as { files?: RequestedUploadFile[] };
    const files = Array.isArray(body.files) ? body.files : [];
    if (files.length === 0) {
      return NextResponse.json({ error: 'Please select at least one file.' }, { status: 400 });
    }
    if (files.length > MAX_PAPER_FILES_PER_SUBMISSION) {
      return NextResponse.json(
        { error: `You can upload at most ${MAX_PAPER_FILES_PER_SUBMISSION} files per submission.` },
        { status: 400 },
      );
    }

    const allowedTypes =
      assessment.allowedFileTypes && assessment.allowedFileTypes.length > 0
        ? assessment.allowedFileTypes
        : [...DEFAULT_ALLOWED_PAPER_TYPES];
    const maxSizeMb = Math.max(1, assessment.maxFileSizeMb || 15);

    const uploads: {
      objectKey: string;
      uploadUrl: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      expiresInSeconds: number;
    }[] = [];

    for (const file of files) {
      const safeName = sanitizePaperFileName(file.fileName ?? '');
      const mimeType = (file.mimeType ?? '').trim().toLowerCase();
      const sizeBytes = Number(file.sizeBytes);
      const check = validatePaperUploadMeta(
        { fileName: safeName, mimeType, sizeBytes },
        allowedTypes,
        maxSizeMb,
      );
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const objectKey = `assessments/${id}/submissions/${auth.userId}/${randomUUID()}-${safeName}`;
      const uploadUrl = await createPrivateUploadUrl(objectKey, mimeType, sizeBytes, 300);
      uploads.push({
        objectKey,
        uploadUrl,
        fileName: safeName,
        mimeType,
        sizeBytes,
        expiresInSeconds: 300,
      });
    }

    return NextResponse.json(
      { uploads },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/paper-submissions/upload-url POST] Error:', error);
    return NextResponse.json({ error: 'Failed to prepare upload URLs' }, { status: 500 });
  }
}
