// app/api/admin/assessments/[id]/paper-submissions/[submissionId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { validatePaperScore } from '@/lib/assessment/uploaded-paper';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

const MARK_ROLES = ['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR'];

// PUT — mark a paper submission (DRAFT or RELEASE), strictly validating 0 <= score <= total and logging every change
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; submissionId: string }> },
) {
  try {
    const auth = await getAuthUser(MARK_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, submissionId } = await params;
    const body = (await req.json()) as {
      score?: unknown;
      feedback?: string | null;
      action?: 'DRAFT' | 'RELEASE';
      reason?: string | null;
    };

    const action = body.action === 'RELEASE' ? 'RELEASE' : 'DRAFT';
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

    const submission = await prisma.paperSubmission.findFirst({
      where: { id: submissionId, assessmentId: id },
      include: {
        assessment: {
          select: {
            id: true,
            mode: true,
            maxGrade: true,
            passingScore: true,
            passMarkOverride: true,
            course: { select: { id: true, programme: { select: { institutionId: true } } } },
          },
        },
      },
    });

    if (!submission || submission.assessment.mode !== 'UPLOADED_PAPER') {
      return NextResponse.json({ error: 'Paper submission not found' }, { status: 404 });
    }

    const institutionId = submission.assessment.course?.programme?.institutionId ?? null;
    if (submission.assessment.course) {
      assertTenantScope(auth.user, institutionId);
      const access = await checkCourseManageAccess(auth, submission.assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const total = submission.total ?? submission.assessment.maxGrade;
    const scoreCheck = validatePaperScore(body.score, total);
    if (!scoreCheck.valid) {
      return NextResponse.json({ error: scoreCheck.error }, { status: 400 });
    }

    const percentage = toPercent(scoreCheck.score, total);
    const band = gradeForPercent(percentage);
    const passed = submission.assessment.passMarkOverride
      ? percentage >= submission.assessment.passingScore
      : isPass(percentage);

    const now = new Date();
    const nextStatus = action === 'RELEASE' ? 'RELEASED' : 'DRAFT';
    const oldScore = submission.score;
    const oldStatus = submission.status;
    const isChangingReleased =
      oldStatus === 'RELEASED' && (oldScore !== scoreCheck.score || oldStatus !== nextStatus);

    if (isChangingReleased && reason.length === 0) {
      return NextResponse.json(
        { error: 'A reason is required when changing a released mark or status.' },
        { status: 400 },
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.paperSubmission.update({
        where: { id: submissionId },
        data: {
          score: scoreCheck.score,
          total,
          percentage,
          passed,
          gradeLetter: band.grade,
          gradePoints: band.points,
          feedback: typeof body.feedback === 'string' ? body.feedback : null,
          status: nextStatus,
          markedBy: auth.userId,
          markedAt: now,
          ...(action === 'RELEASE' ? { releasedAt: now } : {}),
        },
      });

      await writeSecurityAuditEvent(tx, {
        actorId: auth.userId,
        tenantId: institutionId,
        action:
          isChangingReleased
            ? 'assessment.paper.released_mark_changed'
            : action === 'RELEASE'
              ? 'assessment.paper.released'
              : 'assessment.paper.marked',
        entityType: 'paper_submission',
        entityId: submissionId,
      });

      console.info(
        JSON.stringify({
          event: 'assessment.paper.mark_audit',
          submissionId,
          assessmentId: id,
          actorId: auth.userId,
          tenantId: institutionId,
          oldScore,
          newScore: scoreCheck.score,
          total,
          oldStatus,
          newStatus: nextStatus,
          reason: reason || null,
          at: now.toISOString(),
        }),
      );

      return saved;
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/paper-submissions/[submissionId] PUT] Error:', error);
    return NextResponse.json({ error: 'Failed to save marks' }, { status: 500 });
  }
}
