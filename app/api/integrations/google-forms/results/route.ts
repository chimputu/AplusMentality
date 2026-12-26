// app/api/integrations/google-forms/results/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getGoogleFormsTokenSecret,
  getGoogleFormsWebhookSecret,
  GOOGLE_FORMS_GRADER_VERSION,
  isRequestTimestampFresh,
  verifyStudentFormToken,
  verifyWebhookSignature,
} from '@/lib/integrations/google-forms';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';

interface IncomingFormResult {
  responseId?: unknown;
  email?: unknown;
  token?: unknown;
  score?: unknown;
  total?: unknown;
  hasManual?: unknown;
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
        passingScore: true,
        passMarkOverride: true,
        course: { select: { programme: { select: { institutionId: true } } } },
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
      const score =
        typeof raw.score === 'number' && Number.isFinite(raw.score) ? raw.score : null;
      const total =
        typeof raw.total === 'number' && Number.isFinite(raw.total) ? raw.total : null;
      const hasManual = Boolean(raw.hasManual);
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

      // Compute MU grading fields whenever score and positive total are available
      const hasValidScore = score !== null && total !== null && total > 0;
      const percentage = hasValidScore ? toPercent(score, total) : null;
      const band = percentage !== null ? gradeForPercent(percentage) : null;
      const passed =
        percentage !== null
          ? assessment.passMarkOverride
            ? percentage >= assessment.passingScore
            : isPass(percentage)
          : null;

      let status: 'GRADED' | 'PROVISIONAL' | 'UNMATCHED';
      if (!matchedUserId) {
        status = 'UNMATCHED';
        unmatchedCount++;
      } else if (hasManual) {
        status = 'PROVISIONAL';
        provisionalCount++;
        matchedCount++;
      } else {
        status = 'GRADED';
        matchedCount++;
      }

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
          gradedAt: hasValidScore && !hasManual ? syncedAt : null,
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
          status: matchedUserId ? (hasManual ? 'PROVISIONAL' : 'GRADED') : undefined,
          gradedAt: hasValidScore && !hasManual ? syncedAt : null,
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
      skippedCount,
    });
  } catch (error) {
    console.error('[integrations/google-forms/results POST] Error:', error);
    return NextResponse.json({ error: 'Failed to sync form results' }, { status: 500 });
  }
}
