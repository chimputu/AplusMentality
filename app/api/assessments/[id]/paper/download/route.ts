// app/api/assessments/[id]/paper/download/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import {
  getStudentCourseEnrollment,
  resolveEffectiveAssessmentWindow,
} from '@/lib/auth/enrollment';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { checkAssessmentWindow } from '@/lib/assessment/window';
import { prisma } from '@/lib/prisma';
import { createPrivateDownloadUrl } from '@/lib/materials/storage';

// GET — issue a short-lived (5m) presigned URL to download an assessment's question paper
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      select: {
        id: true,
        mode: true,
        isPublished: true,
        openAt: true,
        dueDate: true,
        closeAt: true,
        paperObjectKey: true,
        paperFileName: true,
        paperMimeType: true,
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

    if (!assessment || assessment.mode !== 'UPLOADED_PAPER' || !assessment.paperObjectKey) {
      return NextResponse.json({ error: 'Question paper not found' }, { status: 404 });
    }

    if (auth.role === 'STUDENT') {
      if (!assessment.isPublished) {
        return NextResponse.json({ error: 'Assessment is not published' }, { status: 403 });
      }
      assertTenantScope(auth.user, assessment.course?.programme?.institutionId ?? null);
      let enrollmentStatus: 'ACTIVE' | 'CARRIED' | 'COMPLETED' | 'DROPPED' | null = null;
      if (assessment.course?.id) {
        const enrollment = await getStudentCourseEnrollment(auth.userId, assessment.course.id);
        if (!enrollment) {
          return NextResponse.json({ error: 'You must be enrolled in this course.' }, { status: 403 });
        }
        enrollmentStatus = enrollment.status;
      }

      const now = new Date();
      const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
        assessment,
        assessment.retakeWindows ?? [],
        { clerkUserId: auth.userId, enrollmentStatus, now },
      );
      if (effectiveWindow.openAt && now < effectiveWindow.openAt) {
        return NextResponse.json(
          { error: 'This question paper is not open yet.' },
          { status: 403 },
        );
      }
      const windowCheck = checkAssessmentWindow(effectiveWindow, now, 'start');
      if (!windowCheck.allowed && windowCheck.reason?.toLowerCase().includes('not open')) {
        return NextResponse.json({ error: windowCheck.reason }, { status: 403 });
      }
    } else if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const url = await createPrivateDownloadUrl(
      assessment.paperObjectKey,
      assessment.paperMimeType || 'application/pdf',
      assessment.paperFileName || 'question-paper.pdf',
      'attachment',
    );

    return NextResponse.json(
      { url, fileName: assessment.paperFileName },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[assessments/[id]/paper/download GET] Error:', error);
    return NextResponse.json({ error: 'Failed to prepare download' }, { status: 500 });
  }
}
