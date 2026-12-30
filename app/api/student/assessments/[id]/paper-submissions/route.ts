// app/api/student/assessments/[id]/paper-submissions/route.ts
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
import {
  putPrivateObject,
  deletePrivateObject,
  getPrivateObjectSize,
  getPrivateObjectPrefix,
} from '@/lib/materials/storage';
import {
  DEFAULT_ALLOWED_PAPER_TYPES,
  isPaperScannerEnabled,
  MAX_PAPER_FILES_PER_SUBMISSION,
  MAX_PAPER_SUBMISSIONS_PER_HOUR,
  sanitizePaperFileName,
  validatePaperUpload,
  validatePaperUploadMeta,
} from '@/lib/assessment/uploaded-paper';
import { matchesFileMagicBytes } from '@/lib/security/file-signature';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import {
  needsRealName,
  REAL_NAME_ASSESSMENT_MESSAGE,
  REAL_NAME_REQUIRED_CODE,
} from '@/lib/auth/profile-name';

// GET — list the current student's own paper submissions (never another student's)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      select: {
        id: true,
        mode: true,
        course: { select: { id: true, programme: { select: { institutionId: true } } } },
      },
    });
    if (!assessment || assessment.mode !== 'UPLOADED_PAPER') {
      return NextResponse.json({ error: 'Uploaded paper assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, assessment.course?.programme?.institutionId ?? null);

    const submissions = await prisma.paperSubmission.findMany({
      where: { assessmentId: id, userId: auth.userId },
      orderBy: { attemptNumber: 'desc' },
      include: {
        files: {
          orderBy: { uploadedAt: 'asc' },
          select: {
            id: true,
            fileName: true,
            mimeType: true,
            sizeBytes: true,
            scanState: true,
            uploadedAt: true,
          },
        },
      },
    });

    // Redact marks and feedback until staff explicitly RELEASE the submission
    const sanitized = submissions.map((s) =>
      s.status === 'RELEASED'
        ? s
        : {
            ...s,
            score: null,
            percentage: null,
            passed: null,
            gradeLetter: null,
            gradePoints: null,
            feedback: null,
          },
    );

    return NextResponse.json(sanitized);
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/paper-submissions GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load submissions' }, { status: 500 });
  }
}

// POST — submit one or more answer files for an UPLOADED_PAPER assessment (unlimited retakes)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const uploadedKeys: string[] = [];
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

    const allowedTypes =
      assessment.allowedFileTypes && assessment.allowedFileTypes.length > 0
        ? assessment.allowedFileTypes
        : [...DEFAULT_ALLOWED_PAPER_TYPES];
    const maxSizeMb = Math.max(1, assessment.maxFileSizeMb || 15);
    const initialScanState = isPaperScannerEnabled() ? 'PENDING' : 'PENDING';
    const fileRecords: {
      objectKey: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      scanState: string;
    }[] = [];

    const contentType = req.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await req.json()) as {
        files?: { objectKey?: string; fileName?: string; mimeType?: string; sizeBytes?: number }[];
      };
      const directFiles = Array.isArray(body.files) ? body.files : [];
      if (directFiles.length === 0) {
        return NextResponse.json({ error: 'Please attach at least one answer file.' }, { status: 400 });
      }
      if (directFiles.length > MAX_PAPER_FILES_PER_SUBMISSION) {
        return NextResponse.json(
          { error: `You can upload at most ${MAX_PAPER_FILES_PER_SUBMISSION} files per submission.` },
          { status: 400 },
        );
      }

      const expectedPrefix = `assessments/${id}/submissions/${auth.userId}/`;
      for (const item of directFiles) {
        const objectKey = typeof item.objectKey === 'string' ? item.objectKey.trim() : '';
        if (!objectKey.startsWith(expectedPrefix) || objectKey.includes('..')) {
          return NextResponse.json({ error: 'Invalid uploaded file ownership key.' }, { status: 403 });
        }
        const safeName = sanitizePaperFileName(item.fileName ?? '');
        const mimeType = (item.mimeType ?? '').trim().toLowerCase();
        const actualSize = await getPrivateObjectSize(objectKey);
        if (actualSize === null) {
          return NextResponse.json({ error: `Uploaded file "${safeName}" was not found in storage.` }, { status: 400 });
        }
        const metaCheck = validatePaperUploadMeta(
          { fileName: safeName, mimeType, sizeBytes: actualSize },
          allowedTypes,
          maxSizeMb,
        );
        if (!metaCheck.valid) {
          await deletePrivateObject(objectKey).catch(() => {});
          return NextResponse.json({ error: metaCheck.error }, { status: 400 });
        }
        const prefixBytes = await getPrivateObjectPrefix(objectKey, 32);
        if (!matchesFileMagicBytes(Buffer.from(prefixBytes), mimeType)) {
          await deletePrivateObject(objectKey).catch(() => {});
          return NextResponse.json(
            { error: `File "${safeName}" contents do not match its declared type (${mimeType}).` },
            { status: 400 },
          );
        }
        uploadedKeys.push(objectKey);
        fileRecords.push({
          objectKey,
          fileName: safeName,
          mimeType,
          sizeBytes: actualSize,
          scanState: initialScanState,
        });
      }
    } else {
      const formData = await req.formData();
      const rawFiles = formData.getAll('files').filter((v): v is File => v instanceof File);
      const singleFile = formData.get('file');
      const files = rawFiles.length > 0 ? rawFiles : singleFile instanceof File ? [singleFile] : [];

      if (files.length === 0) {
        return NextResponse.json({ error: 'Please attach at least one answer file.' }, { status: 400 });
      }
      if (files.length > MAX_PAPER_FILES_PER_SUBMISSION) {
        return NextResponse.json(
          { error: `You can upload at most ${MAX_PAPER_FILES_PER_SUBMISSION} files per submission.` },
          { status: 400 },
        );
      }

      const validatedFiles: { fileName: string; mimeType: string; sizeBytes: number; buffer: Buffer }[] = [];
      for (const file of files) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const safeName = sanitizePaperFileName(file.name);
        const check = validatePaperUpload(
          { fileName: safeName, mimeType: file.type, sizeBytes: buffer.length, buffer },
          allowedTypes,
          maxSizeMb,
        );
        if (!check.valid) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        validatedFiles.push({ fileName: safeName, mimeType: file.type, sizeBytes: buffer.length, buffer });
      }

      for (const vf of validatedFiles) {
        const objectKey = `assessments/${id}/submissions/${auth.userId}/${randomUUID()}-${vf.fileName}`;
        await putPrivateObject(objectKey, vf.buffer, vf.mimeType, 'assessment-paper-submission');
        uploadedKeys.push(objectKey);
        fileRecords.push({
          objectKey,
          fileName: vf.fileName,
          mimeType: vf.mimeType,
          sizeBytes: vf.sizeBytes,
          scanState: initialScanState,
        });
      }
    }

    const submission = await prisma.$transaction(
      async (tx) => {
        const latest = await tx.paperSubmission.findFirst({
          where: { assessmentId: id, userId: auth.userId },
          orderBy: { attemptNumber: 'desc' },
          select: { attemptNumber: true },
        });
        const attemptNumber = (latest?.attemptNumber ?? 0) + 1;

        const created = await tx.paperSubmission.create({
          data: {
            assessmentId: id,
            userId: auth.userId,
            attemptNumber,
            status: 'PENDING',
            total: assessment.maxGrade,
            submittedAt: now,
            files: {
              create: fileRecords,
            },
          },
          include: {
            files: {
              select: {
                id: true,
                fileName: true,
                mimeType: true,
                sizeBytes: true,
                scanState: true,
                uploadedAt: true,
              },
            },
          },
        });

        await writeSecurityAuditEvent(tx, {
          actorId: auth.userId,
          tenantId: assessment.course?.programme?.institutionId ?? null,
          action: 'assessment.paper.submitted',
          entityType: 'paper_submission',
          entityId: created.id,
        });

        return created;
      },
      { isolationLevel: 'Serializable' },
    );

    return NextResponse.json(
      {
        receipt: {
          submissionId: submission.id,
          attemptNumber: submission.attemptNumber,
          submittedAt: submission.submittedAt.toISOString(),
          status: submission.status,
          files: submission.files,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    for (const key of uploadedKeys) {
      await deletePrivateObject(key).catch(() => {});
    }
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/paper-submissions POST] Error:', error);
    return NextResponse.json({ error: 'Failed to submit answer files' }, { status: 500 });
  }
}
