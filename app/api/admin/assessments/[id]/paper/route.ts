// app/api/admin/assessments/[id]/paper/route.ts
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { putPrivateObject, deletePrivateObject } from '@/lib/materials/storage';
import {
  QUESTION_PAPER_ALLOWED_TYPES,
  sanitizePaperFileName,
  validatePaperUpload,
} from '@/lib/assessment/uploaded-paper';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

const MANAGE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR'];

// POST — upload or replace the private question paper (PDF or DOCX) for an UPLOADED_PAPER assessment
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, programme: { select: { institutionId: true } } } },
      },
    });

    if (!assessment || assessment.mode !== 'UPLOADED_PAPER') {
      return NextResponse.json({ error: 'Uploaded paper assessment not found' }, { status: 404 });
    }

    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'A question paper file (PDF or DOCX) is required.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = sanitizePaperFileName(file.name);
    const maxSizeMb = Math.max(1, assessment.maxFileSizeMb || 15);
    const check = validatePaperUpload(
      { fileName: safeName, mimeType: file.type, sizeBytes: buffer.length, buffer },
      QUESTION_PAPER_ALLOWED_TYPES,
      maxSizeMb,
    );
    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const objectKey = `assessments/${id}/paper/${randomUUID()}-${safeName}`;
    await putPrivateObject(objectKey, buffer, file.type, 'assessment-question-paper');

    const previousKey = assessment.paperObjectKey;
    const updated = await prisma.assessment.update({
      where: { id },
      data: {
        paperObjectKey: objectKey,
        paperFileName: safeName,
        paperMimeType: file.type,
        paperSizeBytes: buffer.length,
      },
      select: {
        id: true,
        paperFileName: true,
        paperMimeType: true,
        paperSizeBytes: true,
      },
    });

    await writeSecurityAuditEvent(prisma, {
      actorId: auth.userId,
      tenantId: assessment.course?.programme?.institutionId ?? null,
      action: 'assessment.paper.uploaded',
      entityType: 'assessment',
      entityId: id,
    });

    if (previousKey && previousKey !== objectKey) {
      await deletePrivateObject(previousKey).catch(() => {});
    }

    return NextResponse.json(updated, { status: 201 });
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/paper POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to upload question paper' },
      { status: 500 },
    );
  }
}
