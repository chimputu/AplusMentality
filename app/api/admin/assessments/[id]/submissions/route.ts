// app/api/admin/assessments/[id]/submissions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { GRADER_VERSION } from '@/lib/assessment/grader';
import { buildMergedGradingAnswers } from '@/lib/assessment/auto-subtotal';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';

const GRADE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR'];

// GET — list submissions for an assessment (admins in institution or assigned lecturers/tutors)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(GRADE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter'); // 'ALL' | 'PENDING' | 'GRADED'

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: { course: { select: { id: true, programme: { select: { institutionId: true } } } } },
    });
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // SECURITY: Enforce tenant scoping and assigned-course access for lecturers/tutors
    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json(
          { error: 'Forbidden' },
          { status: access.reason === 'not_found' ? 404 : 403 }
        );
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let submissions: unknown[] = [];

    if (assessment.mode === 'NATIVE') {
      const where: { assessmentId: string; score?: number | { not: number | null } | null } = { assessmentId: id };
      if (filter === 'PENDING') where.score = null;
      if (filter === 'GRADED') where.score = { not: null };

      submissions = await prisma.assessmentAttempt.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
    } else {
      // GOOGLE_FORM mode
      const where: { assessmentId: string; status?: string; score?: number | { not: number | null } | null } = { assessmentId: id };
      if (filter === 'PENDING') where.status = 'PENDING';
      if (filter === 'UNMATCHED') where.status = 'UNMATCHED';
      if (filter === 'PROVISIONAL') where.status = 'PROVISIONAL';
      if (filter === 'GRADED') where.status = 'GRADED';

      submissions = await prisma.formResponse.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
    }

    return NextResponse.json(submissions);
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/submissions GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch submissions' },
      { status: 500 }
    );
  }
}

// PUT — manually grade a submission (admins in institution or assigned lecturers/tutors)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(GRADE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { submissionId, score, total, feedback, mode, questionMarks } = body as {
      submissionId?: string;
      score?: number;
      total?: number | null;
      feedback?: string | null;
      mode?: string;
      questionMarks?: Array<{ questionId: string; pointsEarned: number; feedback?: string | null }>;
    };

    if (!submissionId) {
      return NextResponse.json(
        { error: 'Submission ID is required' },
        { status: 400 }
      );
    }

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, programme: { select: { institutionId: true } } } },
        questions: {
          select: {
            id: true,
            order: true,
            type: true,
            prompt: true,
            points: true,
            options: true,
            correctId: true,
            correctText: true,
            acceptedAnswers: true,
            correctNumber: true,
            tolerance: true,
            matchingPairs: true,
            explanation: true,
          },
        },
      },
    });
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json(
          { error: 'You can only grade submissions for courses you manage' },
          { status: access.reason === 'not_found' ? 404 : 403 }
        );
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const effectiveMode = mode ?? assessment.mode;
    const hasPerQuestionMarks =
      effectiveMode === 'NATIVE' && Array.isArray(questionMarks) && questionMarks.length > 0;

    if (!hasPerQuestionMarks) {
      if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) {
        return NextResponse.json({ error: 'Valid non-negative score is required' }, { status: 400 });
      }
      if (total !== undefined && total !== null && (typeof total !== 'number' || !Number.isFinite(total) || total < 0)) {
        return NextResponse.json({ error: 'Valid non-negative total is required' }, { status: 400 });
      }
    }

    let updated;

    if (effectiveMode === 'NATIVE') {
      const existingAttempt = await prisma.assessmentAttempt.findFirst({
        where: { id: submissionId, assessmentId: id },
        select: {
          id: true,
          totalPoints: true,
          answers: true,
          normalizedAnswers: {
            select: {
              questionId: true,
              selectedOptionId: true,
              textAnswer: true,
              numericAnswer: true,
              pointsEarned: true,
              feedback: true,
            },
          },
        },
      });
      if (!existingAttempt) {
        return NextResponse.json({ error: 'Submission not found for this assessment' }, { status: 404 });
      }

      if (hasPerQuestionMarks && questionMarks) {
        const questionById = new Map(assessment.questions.map((q) => [q.id, q]));
        const submittedMap = new Map<string, { pointsEarned: number; feedback: string | null }>();

        for (const entry of questionMarks) {
          const q = questionById.get(entry?.questionId);
          if (!q) {
            return NextResponse.json(
              { error: `Question ${entry?.questionId ?? ''} does not belong to this assessment` },
              { status: 400 },
            );
          }
          if (typeof entry.pointsEarned !== 'number' || !Number.isFinite(entry.pointsEarned)) {
            return NextResponse.json(
              { error: `Valid numeric mark is required for question ${q.id}` },
              { status: 400 },
            );
          }
          if (entry.pointsEarned < 0 || entry.pointsEarned > q.points) {
            return NextResponse.json(
              { error: `Mark (${entry.pointsEarned}) must be between 0 and ${q.points}` },
              { status: 400 },
            );
          }
          submittedMap.set(q.id, {
            pointsEarned: entry.pointsEarned,
            feedback: typeof entry.feedback === 'string' && entry.feedback.trim() ? entry.feedback.trim() : null,
          });
        }

        const mergedAnswers = buildMergedGradingAnswers(
          assessment.questions,
          existingAttempt.normalizedAnswers,
          existingAttempt.answers,
        );
        const existingByQ = new Map(mergedAnswers.map((a) => [a.questionId, a]));
        let totalRaw = 0;
        for (const q of assessment.questions) {
          const submitted = submittedMap.get(q.id);
          if (submitted) {
            totalRaw += submitted.pointsEarned;
          } else {
            totalRaw += existingByQ.get(q.id)?.pointsEarned ?? 0;
          }
        }

        const computedScore = Math.floor(totalRaw + 0.5);
        const questionTotal = assessment.questions.reduce((sum, q) => sum + q.points, 0);
        const effectiveTotal = questionTotal > 0 ? questionTotal : existingAttempt.totalPoints ?? 0;
        const percentage = effectiveTotal > 0 ? toPercent(computedScore, effectiveTotal) : null;
        const band = percentage !== null ? gradeForPercent(percentage) : null;
        const passed =
          percentage !== null
            ? assessment.passMarkOverride
              ? percentage >= assessment.passingScore
              : isPass(percentage)
            : null;

        updated = await prisma.$transaction(async (tx) => {
          for (const [questionId, mark] of submittedMap.entries()) {
            await tx.answer.upsert({
              where: { attemptId_questionId: { attemptId: submissionId, questionId } },
              create: {
                attemptId: submissionId,
                questionId,
                pointsEarned: mark.pointsEarned,
                isCorrect: mark.pointsEarned >= (questionById.get(questionId)?.points ?? 0),
                feedback: mark.feedback,
              },
              update: {
                pointsEarned: mark.pointsEarned,
                isCorrect: mark.pointsEarned >= (questionById.get(questionId)?.points ?? 0),
                feedback: mark.feedback,
              },
            });
          }

          return tx.assessmentAttempt.update({
            where: { id: submissionId },
            data: {
              score: computedScore,
              totalPoints: effectiveTotal > 0 ? effectiveTotal : null,
              percentage,
              passed,
              gradeLetter: band?.grade ?? null,
              gradePoints: band?.points ?? null,
              graderVersion: GRADER_VERSION,
              feedback: feedback ?? null,
              gradedAt: new Date(),
              gradedBy: auth.userId,
            },
          });
        });
      } else {
        const numericScore = score!;
        const effectiveTotal =
          typeof total === 'number' && total > 0
            ? total
            : existingAttempt.totalPoints;

        if (typeof effectiveTotal === 'number' && effectiveTotal > 0 && numericScore > effectiveTotal) {
          return NextResponse.json(
            { error: `Score (${numericScore}) cannot exceed total marks (${effectiveTotal})` },
            { status: 400 },
          );
        }

        const hasTotal = typeof effectiveTotal === 'number' && effectiveTotal > 0;
        const percentage = hasTotal ? toPercent(numericScore, effectiveTotal) : null;
        const band = percentage !== null ? gradeForPercent(percentage) : null;
        const passed =
          percentage !== null
            ? assessment.passMarkOverride
              ? percentage >= assessment.passingScore
              : isPass(percentage)
            : null;

        updated = await prisma.assessmentAttempt.update({
          where: { id: submissionId },
          data: {
            score: numericScore,
            totalPoints: effectiveTotal ?? null,
            percentage,
            passed,
            gradeLetter: band?.grade ?? null,
            gradePoints: band?.points ?? null,
            graderVersion: GRADER_VERSION,
            feedback,
            gradedAt: new Date(),
            gradedBy: auth.userId,
          },
        });
      }
    } else {
      const numericScore = score!;
      const existingResponse = await prisma.formResponse.findFirst({
        where: { id: submissionId, assessmentId: id },
        select: { id: true, total: true },
      });
      if (!existingResponse) {
        return NextResponse.json({ error: 'Submission not found for this assessment' }, { status: 404 });
      }

      const effectiveTotal =
        typeof total === 'number' && total > 0
          ? total
          : existingResponse.total;

      if (typeof effectiveTotal === 'number' && effectiveTotal > 0 && numericScore > effectiveTotal) {
        return NextResponse.json(
          { error: `Score (${numericScore}) cannot exceed total marks (${effectiveTotal})` },
          { status: 400 },
        );
      }

      const hasTotal = typeof effectiveTotal === 'number' && effectiveTotal > 0;
      const percentage = hasTotal ? toPercent(numericScore, effectiveTotal) : null;
      const band = percentage !== null ? gradeForPercent(percentage) : null;
      const passed =
        percentage !== null
          ? assessment.passMarkOverride
            ? percentage >= assessment.passingScore
            : isPass(percentage)
          : null;

      updated = await prisma.formResponse.update({
        where: { id: submissionId },
        data: {
          score: numericScore,
          total: effectiveTotal ?? null,
          percentage,
          passed,
          gradeLetter: band?.grade ?? null,
          gradePoints: band?.points ?? null,
          feedback,
          status: 'GRADED',
          gradedAt: new Date(),
          gradedBy: auth.userId,
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error: unknown) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/submissions PUT] Error:', error);
    return NextResponse.json(
      { error: 'Failed to grade submission' },
      { status: 500 }
    );
  }
}
