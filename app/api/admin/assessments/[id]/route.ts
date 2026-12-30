// app/api/admin/assessments/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { MU_PASS_MARK } from '@/lib/grading/mu-scale';
import {
  extractGoogleFormEditId,
  extractPrefillEntryId,
  validateGoogleFormLinks,
} from '@/lib/integrations/google-forms';
import { isPaperScannerEnabled, SCANNER_SETUP_MESSAGE } from '@/lib/assessment/uploaded-paper';

// GET — single assessment (admin only, tenant-scoped)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            programme: { select: { institutionId: true } },
          },
        },
        questions: { orderBy: { order: 'asc' } },
        _count: {
          select: {
            attempts: true,
            formResponses: true,
          },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);

    return NextResponse.json(assessment);
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] GET] Error');
    return NextResponse.json(
      { error: 'Failed to fetch assessment' },
      { status: 500 }
    );
  }
}

// PUT — update an assessment (admin only, tenant-scoped)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;
    const body = await req.json();

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: { select: { programme: { select: { institutionId: true } } } },
        questions: true,
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);

    const { questions, ...updateData } = body;

    // MU policy: passingScore is locked to MU_PASS_MARK (50%) unless a SUPER_ADMIN
    // explicitly sets passMarkOverride: true.
    const isSuperAdmin = auth.role === 'SUPER_ADMIN';
    const currentOverride = Boolean(assessment.passMarkOverride);
    const nextOverride =
      updateData.passMarkOverride !== undefined
        ? Boolean(updateData.passMarkOverride)
        : currentOverride;

    if (
      updateData.passMarkOverride !== undefined &&
      nextOverride !== currentOverride &&
      !isSuperAdmin
    ) {
      return NextResponse.json(
        { error: 'Only SUPER_ADMIN may override the official MU pass mark.' },
        { status: 403 }
      );
    }

    if (updateData.passingScore !== undefined && updateData.passingScore !== null) {
      const nextScore = Number(updateData.passingScore);
      if (nextScore !== MU_PASS_MARK && !nextOverride) {
        return NextResponse.json(
          {
            error: `Pass mark is locked to ${MU_PASS_MARK}% (MU scale). Only SUPER_ADMIN may set passMarkOverride: true.`,
          },
          { status: 400 }
        );
      }
      if (nextOverride && nextScore !== assessment.passingScore && !isSuperAdmin) {
        return NextResponse.json(
          { error: 'Only SUPER_ADMIN may change an overridden pass mark.' },
          { status: 403 }
        );
      }
      updateData.passingScore = nextScore;
    } else if (updateData.passMarkOverride === false) {
      updateData.passingScore = MU_PASS_MARK;
    }

    const ALLOWED_UPDATE_FIELDS = new Set([
      'title',
      'description',
      'type',
      'mode',
      'liveStatus',
      'embedUrl',
      'formUrl',
      'googleFormId',
      'googleFormEditUrl',
      'googleFormPrefillEntryId',
      'fileUrl',
      'contentType',
      'timeLimit',
      'openAt',
      'closeAt',
      'maxGrade',
      'passingScore',
      'passMarkOverride',
      'allowPartialSubmission',
      'attemptsMax',
      'attemptCooldownHrs',
      'keepBestScore',
      'shuffleQs',
      'showAnswersAfter',
      'resultsReleasedAt',
      'proctored',
      'maxTabSwitches',
      'requireFullscreen',
      'disableCopyPaste',
      'requireCamera',
      'dueDate',
      'isPublished',
    ]);

    // Build update data strictly from allowlisted fields (blocks courseId, createdBy, id, etc.)
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updateData)) {
      if (ALLOWED_UPDATE_FIELDS.has(key) && value !== undefined) {
        data[key] = value;
      }
    }
    const prefillUrlInput = updateData.googleFormPrefillUrl as string | undefined;

    if (
      data.googleFormId !== undefined ||
      data.googleFormEditUrl !== undefined ||
      data.formUrl !== undefined ||
      prefillUrlInput !== undefined
    ) {
      const linkCheck = validateGoogleFormLinks({
        formUrl: data.formUrl as string | undefined,
        googleFormEditUrl: data.googleFormEditUrl as string | undefined,
        googleFormPrefillUrl: prefillUrlInput,
      });
      if (!linkCheck.valid) {
        const firstError =
          linkCheck.errors.googleFormEditUrl ??
          linkCheck.errors.formUrl ??
          linkCheck.errors.googleFormPrefillUrl ??
          'Invalid Google Form URLs.';
        return NextResponse.json(
          { error: firstError, fieldErrors: linkCheck.errors },
          { status: 400 }
        );
      }
    }

    if (
      data.googleFormId !== undefined ||
      data.googleFormEditUrl !== undefined
    ) {
      const extractedId =
        extractGoogleFormEditId(data.googleFormId as string | undefined) ??
        extractGoogleFormEditId(data.googleFormEditUrl as string | undefined);
      if (extractedId) {
        data.googleFormId = extractedId;
      }
    }
    if (data.googleFormPrefillEntryId !== undefined || prefillUrlInput !== undefined) {
      const extractedEntry =
        extractPrefillEntryId(data.googleFormPrefillEntryId as string | undefined) ??
        extractPrefillEntryId(prefillUrlInput);
      if (extractedEntry) {
        data.googleFormPrefillEntryId = extractedEntry;
      }
    }

    if (
      assessment.mode === 'UPLOADED_PAPER' &&
      data.isPublished === true &&
      !isPaperScannerEnabled()
    ) {
      return NextResponse.json(
        { error: SCANNER_SETUP_MESSAGE, code: 'SCANNER_NOT_CONFIGURED' },
        { status: 409 },
      );
    }

    if (data.openAt) data.openAt = new Date(data.openAt as string);
    if (data.closeAt) data.closeAt = new Date(data.closeAt as string);
    if (data.dueDate) data.dueDate = new Date(data.dueDate as string);
    if (data.resultsReleasedAt) data.resultsReleasedAt = new Date(data.resultsReleasedAt as string);

    // Handle questions update if provided
    if (questions !== undefined) {
      await prisma.question.deleteMany({ where: { assessmentId: id } });

      for (const q of questions) {
        await prisma.question.create({
          data: {
            assessmentId: id,
            order: q.order ?? 0,
            type: q.type,
            prompt: q.prompt,
            imageUrl: q.imageUrl,
            options: q.options,
            correctId: q.correctId,
            correctText: q.correctText,
            points: q.points ?? 1,
            explanation: q.explanation,
          },
        });
      }
    }

    const updated = await prisma.assessment.update({
      where: { id },
      data,
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
        questions: { orderBy: { order: 'asc' } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] PUT] Error');
    return NextResponse.json(
      { error: 'Failed to update assessment' },
      { status: 500 }
    );
  }
}

// DELETE — delete an assessment (admin only, tenant-scoped)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;

    const existing = await prisma.assessment.findUnique({
      where: { id },
      select: {
        id: true,
        course: { select: { programme: { select: { institutionId: true } } } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, existing.course.programme?.institutionId ?? null);

    await prisma.assessment.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] DELETE] Error');
    return NextResponse.json(
      { error: 'Failed to delete assessment' },
      { status: 500 }
    );
  }
}
