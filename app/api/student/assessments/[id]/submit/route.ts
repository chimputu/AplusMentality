// app/api/student/assessments/[id]/submit/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { gradeAssessment } from '@/lib/grade-assessment';

// POST — submit an assessment attempt
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { attemptId, answers, timeSpent, tabSwitches, fullscreenExits, copyAttempts, violations } = body;

    if (!attemptId) {
      return NextResponse.json(
        { error: 'Attempt ID is required' },
        { status: 400 }
      );
    }

    // Get student's profile
    const student = await prisma.user.findUnique({
      where: { clerkId: auth.userId },
    });

    if (!student) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    // Get attempt
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    if (attempt.userId !== student.clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (attempt.assessmentId !== id) {
      return NextResponse.json(
        { error: 'Attempt does not belong to this assessment' },
        { status: 403 }
      );
    }

    if (attempt.submittedAt || attempt.autoSubmitted) {
      return NextResponse.json(
        { error: 'This attempt has already been submitted.' },
        { status: 400 }
      );
    }

    // Get assessment with questions
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        questions: { orderBy: { order: 'asc' } },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // Grade the attempt
    const gradeResult = gradeAssessment({
      questions: assessment.questions,
      answers: answers || [],
      passingScore: assessment.passingScore,
    });

    const submittedAt = new Date();
    const submission = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.assessmentAttempt.updateMany({
        where: {
          id: attemptId,
          userId: student.clerkId,
          assessmentId: id,
          submittedAt: null,
          autoSubmitted: false,
        },
        data: {
          answers,
          submittedAt,
          timeSpent,
          tabSwitches: tabSwitches ?? 0,
          fullscreenExits: fullscreenExits ?? 0,
          copyAttempts: copyAttempts ?? 0,
          violations,
          score: gradeResult.needsManualGrading ? null : gradeResult.score,
          totalPoints: gradeResult.totalPoints,
          percentage: gradeResult.needsManualGrading ? null : gradeResult.percentage,
          passed: gradeResult.needsManualGrading ? null : gradeResult.passed,
          gradedAt: gradeResult.needsManualGrading ? null : submittedAt,
        },
      });

      if (claimed.count === 0) return null;

      const updatedAttempt = await transaction.assessmentAttempt.findUnique({
        where: { id: attemptId },
      });
      if (!updatedAttempt) {
        throw new Error('Submitted attempt could not be loaded');
      }

      if (assessment.keepBestScore) {
        await transaction.assessmentAttempt.updateMany({
          where: {
            assessmentId: id,
            userId: student.clerkId,
            isBest: true,
          },
          data: { isBest: false },
        });

        if (!gradeResult.needsManualGrading) {
          await transaction.assessmentAttempt.updateMany({
            where: {
              id: attemptId,
              assessmentId: id,
              userId: student.clerkId,
              submittedAt,
            },
            data: { isBest: true },
          });
        }
      }

      const formResponse = assessment.mode === 'GOOGLE_FORM'
        ? await transaction.formResponse.create({
            data: {
              assessmentId: id,
              userId: student.clerkId,
              status: 'SUBMITTED',
              submittedAt,
            },
          })
        : null;

      return { updatedAttempt, formResponse };
    });

    if (!submission) {
      return NextResponse.json(
        { error: 'This attempt has already been submitted.' },
        { status: 409 }
      );
    }

    if (submission.formResponse) {
      return NextResponse.json({
        attempt: submission.updatedAttempt,
        formResponse: submission.formResponse,
        grade: gradeResult,
      });
    }

    return NextResponse.json({
      attempt: submission.updatedAttempt,
      grade: gradeResult,
    });
  } catch (error: unknown) {
    console.error('[student/assessments/[id]/submit POST] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to submit assessment' },
      { status: 500 }
    );
  }
}
