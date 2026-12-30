// app/api/assessments/[id]/paper-submissions/[fileId]/download/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { createPrivateDownloadUrl } from '@/lib/materials/storage';

// GET — download a private student answer file (owner student or scoped staff only)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, fileId } = await params;
    const file = await prisma.paperSubmissionFile.findFirst({
      where: {
        id: fileId,
        submission: { assessmentId: id },
      },
      include: {
        submission: {
          include: {
            assessment: {
              select: {
                id: true,
                course: { select: { id: true, programme: { select: { institutionId: true } } } },
              },
            },
          },
        },
      },
    });

    if (!file) {
      return NextResponse.json({ error: 'Submission file not found' }, { status: 404 });
    }

    const institutionId = file.submission.assessment.course?.programme?.institutionId ?? null;
    if (auth.role === 'STUDENT') {
      if (file.submission.userId !== auth.userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      assertTenantScope(auth.user, institutionId);
    } else if (file.submission.assessment.course) {
      assertTenantScope(auth.user, institutionId);
      const access = await checkCourseManageAccess(auth, file.submission.assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (auth.role !== 'STUDENT' && file.scanState !== 'CLEAN') {
      return NextResponse.json(
        {
          error: `This file cannot be downloaded until it passes malware scanning (current status: ${file.scanState}).`,
        },
        { status: 409 },
      );
    }

    const url = await createPrivateDownloadUrl(
      file.objectKey,
      file.mimeType,
      file.fileName,
      'attachment',
    );

    return NextResponse.json(
      { url, fileName: file.fileName },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[assessments/[id]/paper-submissions/[fileId]/download GET] Error:', error);
    return NextResponse.json({ error: 'Failed to prepare file download' }, { status: 500 });
  }
}
