// app/api/integrations/google-forms/results/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getGoogleFormsTokenSecret,
  getGoogleFormsWebhookSecret,
  GOOGLE_FORMS_GRADER_VERSION,
  isRequestTimestampFresh,
  validateGoogleFormScore,
  verifyStudentFormToken,
  verifyWebhookSignature,
} from '@/lib/integrations/google-forms';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';
import { resolveEffectiveAssessmentWindow } from '@/lib/auth/enrollment';
import { checkAssessmentWindow } from '@/lib/assessment/window';

interface IncomingFormResult {
  responseId?: unknown;
  email?: unknown;
  token?: unknown;
  score?: unknown;
  total?: unknown;
  hasManual?: unknown;
  manualGraded?: unknown;
  isFinal?: unknown;
  submittedAt?: unknown;
}

// POST — ingest graded Google Form responses from Apps Script sync
export async function POST(req: NextRequest) {
  const secret = getGoogleFormsWebhookSecret();
  const tokenSecret = getGoogleFormsTokenSecret();
  if (!secret || !tokenSecret) {
    return NextResponse.json(
      { error: 'Google Forms webhook secret is not configured' },
      { status: 503 },
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-signature');

  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isRequestTimestampFresh(body.sentAt)) {
    return NextResponse.json(
      { error: 'Request timestamp is missing or stale (older than 5 minutes)' },
      { status: 401 },
    );
  }

  const formId = typeof body.formId === 'string' ? body.formId.trim() : '';
  if (!formId) {
    return NextResponse.json({ error: 'formId is required' }, { status: 400 });
  }

  const results = body.results;
  if (!Array.isArray(results)) {
    return NextResponse.json({ error: 'results must be an array' }, { status: 400 });
  }

  try {
    const assessment = await prisma.assessment.findFirst({
      where: {
        mode: 'GOOGLE_FORM',
        googleFormId: formId,
      },
      select: {
        id: true,
        openAt: true,
        dueDate: true,
        closeAt: true,
        passingScore: true,
        passMarkOverride: true,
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

    if (!assessment) {
      return NextResponse.json(
        { error: `No GOOGLE_FORM assessment found for formId: ${formId}` },
        { status: 404 },
      );
    }

    const syncedAt = new Date();
    let matchedCount = 0;
    let unmatchedCount = 0;
    let provisionalCount = 0;
    let skippedCount = 0;
    let lateCount = 0;
    let invalidScoreCount = 0;

    for (const raw of results as IncomingFormResult[]) {
      const responseId = typeof raw?.responseId === 'string' ? raw.responseId.trim() : '';
      if (!responseId) {
        skippedCount++;
        continue;
      }

      const email =
        typeof raw.email === 'string' && raw.email.trim()
          ? raw.email.trim().toLowerCase()
          : null;
      const tokenStr = typeof raw.token === 'string' ? raw.token.trim() : null;
      const rawScore = raw.score;
      const rawTotal = raw.total;
      const hasScoreInput = rawScore !== undefined && rawScore !== null;
      const hasTotalInput = rawTotal !== undefined && rawTotal !== null;

      let score: number | null = null;
      let total: number | null = null;
      if (hasScoreInput || hasTotalInput) {
        const scoreCheck = validateGoogleFormScore(rawScore, rawTotal);
        if (!scoreCheck.valid) {
          invalidScoreCount++;
          skippedCount++;
          continue;
        }
        score = scoreCheck.score;
        total = scoreCheck.total;
      }

      const hasManual = Boolean(raw.hasManual);
      const manualGraded = Boolean(raw.manualGraded || raw.isFinal);
      const submittedAt =
        typeof raw.submittedAt === 'string' || typeof raw.submittedAt === 'number'
          ? new Date(raw.submittedAt)
          : syncedAt;
      const safeSubmittedAt = Number.isNaN(submittedAt.getTime()) ? syncedAt : submittedAt;

      // Verify signed token and match student email
      let matchedUserId: string | null = null;
      let matchReason: string | null = null;

      const tokenPayload = verifyStudentFormToken(tokenStr, tokenSecret);
      if (!tokenPayload) {
        matchReason = tokenStr ? 'INVALID_TOKEN' : 'MISSING_TOKEN';
      } else if (tokenPayload.assessmentId !== assessment.id) {
        matchReason = 'ASSESSMENT_MISMATCH';
      } else {
        const student = await prisma.user.findUnique({
          where: { clerkId: tokenPayload.userId },
          select: { clerkId: true, email: true },
        });
        if (!student) {
          matchReason = 'STUDENT_NOT_FOUND';
        } else if (email && student.email && student.email.trim().toLowerCase() !== email) {
          matchReason = 'EMAIL_MISMATCH';
        } else if (!email) {
          matchReason = 'MISSING_EMAIL';
        } else {
          matchedUserId = student.clerkId;
        }
      }

      // Check existing row so re-syncs preserve manual admin match and respect deadline
      const existing = await prisma.formResponse.findUnique({
        where: { responseId },
        select: { userId: true, status: true },
      });

      const effectiveUserId = matchedUserId ?? existing?.userId ?? null;

      // Enforce deadline & retake windows using the response's submittedAt timestamp
      let enrollmentStatus: 'ACTIVE' | 'CARRIED' | 'COMPLETED' | 'DROPPED' | null = null;
      if (effectiveUserId && assessment.course?.id) {
        const enrollment = await prisma.enrollment.findFirst({
          where: { userId: effectiveUserId, courseId: assessment.course.id },
          select: { status: true },
        });
        if (
          enrollment?.status === 'ACTIVE' ||
          enrollment?.status === 'CARRIED' ||
          enrollment?.status === 'COMPLETED' ||
          enrollment?.status === 'DROPPED'
        ) {
          enrollmentStatus = enrollment.status;
        }
      }

      const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
        assessment,
        assessment.retakeWindows ?? [],
        {
          clerkUserId: effectiveUserId ?? '__anonymous__',
          enrollmentStatus,
          now: safeSubmittedAt,
        },
      );
      const windowCheck = checkAssessmentWindow(effectiveWindow, safeSubmittedAt, 'submit');
      if (!windowCheck.allowed) {
        lateCount++;
        skippedCount++;
        continue;
      }

      // Determine final vs provisional status
      const isProvisional = hasManual && !manualGraded;
      const hasValidScore = score !== null && total !== null && total > 0;
      const percentage = hasValidScore ? toPercent(score!, total!) : null;
      // Never compute or store pass/fail/grade while a response is provisional
      const band = !isProvisional && percentage !== null ? gradeForPercent(percentage) : null;
      const passed =
        !isProvisional && percentage !== null
          ? assessment.passMarkOverride
            ? percentage >= assessment.passingScore
            : isPass(percentage)
          : null;

      let status: 'GRADED' | 'PROVISIONAL' | 'UNMATCHED';
      if (!matchedUserId) {
        status = 'UNMATCHED';
        unmatchedCount++;
      } else if (isProvisional) {
        status = 'PROVISIONAL';
        provisionalCount++;
        matchedCount++;
      } else {
        status = 'GRADED';
        matchedCount++;
      }

      const updateStatus = matchedUserId
        ? isProvisional
          ? 'PROVISIONAL'
          : 'GRADED'
        : undefined;

      await prisma.formResponse.upsert({
        where: { responseId },
        create: {
          assessmentId: assessment.id,
          userId: matchedUserId,
          responseId,
          email,
          score,
          total,
          percentage,
          passed,
          gradeLetter: band?.grade ?? null,
          gradePoints: band?.points ?? null,
          graderVersion: GOOGLE_FORMS_GRADER_VERSION,
          hasManual,
          matchReason,
          status,
          submittedAt: safeSubmittedAt,
          syncedAt,
          gradedAt: hasValidScore && !isProvisional ? syncedAt : null,
        },
        update: {
          email,
          score,
          total,
          percentage,
          passed,
          gradeLetter: band?.grade ?? null,
          gradePoints: band?.points ?? null,
          graderVersion: GOOGLE_FORMS_GRADER_VERSION,
          hasManual,
          syncedAt,
          // Preserve a prior manual admin match if this re-sync arrives without a token match
          ...(matchedUserId ? { userId: matchedUserId, matchReason: null } : {}),
          status: updateStatus,
          gradedAt: hasValidScore && !isProvisional ? syncedAt : null,
        },
      });
    }

    await prisma.assessment.update({
      where: { id: assessment.id },
      data: { googleFormLastSyncedAt: syncedAt },
    });

    return NextResponse.json({
      success: true,
      assessmentId: assessment.id,
      formId,
      syncedAt: syncedAt.toISOString(),
      matchedCount,
      provisionalCount,
      unmatchedCount,
      lateCount,
      invalidScoreCount,
      skippedCount,
    });
  } catch (error) {
    console.error('[integrations/google-forms/results POST] Error:', error);
    return NextResponse.json({ error: 'Failed to sync form results' }, { status: 500 });
  }
}
