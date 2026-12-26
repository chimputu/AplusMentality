import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkAssessmentWindow } from '@/lib/assessment/window';
import { finalizeSavedAttempt } from '@/lib/actions/attempts';
import { resolveEffectiveAssessmentWindow } from '@/lib/auth/enrollment';

export const dynamic = 'force-dynamic';

/**
 * Scheduled job (Vercel Cron) that scans unsubmitted assessment attempts whose
 * effective deadline + grace window has passed and finalises them using their
 * already-saved answers (`autoSubmitted: true`).
 *
 * Protected by `CRON_SECRET` Bearer token; fails closed if unset or mismatched.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const candidates = await prisma.assessmentAttempt.findMany({
    where: {
      submittedAt: null,
      autoSubmitted: false,
      assessment: {
        OR: [
          { closeAt: { not: null } },
          { dueDate: { not: null } },
          { timeLimit: { gt: 0 } },
        ],
      },
    },
    take: 200,
    orderBy: { startedAt: 'asc' },
    select: {
      id: true,
      userId: true,
      startedAt: true,
      assessment: {
        select: {
          courseId: true,
          openAt: true,
          closeAt: true,
          dueDate: true,
          timeLimit: true,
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
      },
    },
  });

  let finalized = 0;
  let skipped = 0;

  for (const attempt of candidates) {
    const enrollment = attempt.assessment.courseId
      ? await prisma.enrollment.findFirst({
          where: { userId: attempt.userId, courseId: attempt.assessment.courseId },
          select: { status: true },
        })
      : null;

    const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
      attempt.assessment,
      attempt.assessment.retakeWindows,
      {
        clerkUserId: attempt.userId,
        enrollmentStatus: enrollment?.status ?? null,
        now,
      },
    );

    const check = checkAssessmentWindow(effectiveWindow, now, 'submit', attempt.startedAt);
    if (!check.allowed && check.expired) {
      await finalizeSavedAttempt(attempt.id, attempt.userId, now);
      finalized += 1;
    } else {
      skipped += 1;
    }
  }

  return NextResponse.json({
    scanned: candidates.length,
    finalized,
    skipped,
    ranAt: now.toISOString(),
  });
}
