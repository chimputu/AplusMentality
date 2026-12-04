// app/api/assignments/submissions/[submissionId]/grade/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  try {
    const authResult = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

    const { submissionId } = await params;
    const body = await req.json();
    const { score, total, feedback, status } = body;

    if (score === undefined || score === null || score === '') {
      return NextResponse.json({ error: 'Score is required' }, { status: 400 });
    }

    const requestId = req.headers.get('x-request-id');
    const submission = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.assignmentSubmission.update({
        where: { id: submissionId },
        data: {
          score: parseInt(String(score), 10),
          total: total ? parseInt(String(total), 10) : undefined,
          feedback: feedback ?? null,
          status: status ?? 'GRADED',
          gradedAt: new Date(),
          gradedBy: authResult.user.clerkId,
        },
      });

      await writeSecurityAuditEvent(transaction, {
        actorId: authResult.user.id,
        tenantId: authResult.user.institutionId,
        action: 'assignment.submission.graded',
        entityType: 'assignment_submission',
        entityId: updated.id,
        requestId,
      });

      return updated;
    });

    return NextResponse.json(submission);
  } catch {
    console.error('[grade] Failed to grade assignment submission');
    return NextResponse.json(
      { error: 'Failed to grade submission' },
      { status: 500 }
    );
  }
}