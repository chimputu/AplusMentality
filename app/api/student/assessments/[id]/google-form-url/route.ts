// app/api/student/assessments/[id]/google-form-url/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import {
  buildPrefilledFormUrl,
  getGoogleFormsTokenSecret,
  signStudentFormToken,
} from '@/lib/integrations/google-forms';

// GET — return the student's Google Form URL with a signed "Student token" prefilled
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const student = await prisma.user.findUnique({
      where: { clerkId: auth.userId },
      select: { clerkId: true, email: true, institutionId: true, role: true },
    });
    if (!student) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      select: {
        id: true,
        mode: true,
        isPublished: true,
        formUrl: true,
        googleFormPrefillEntryId: true,
        course: { select: { programme: { select: { institutionId: true } } } },
      },
    });
    if (!assessment || assessment.mode !== 'GOOGLE_FORM') {
      return NextResponse.json({ error: 'Google Form assessment not found' }, { status: 404 });
    }
    if (!assessment.isPublished) {
      return NextResponse.json({ error: 'Assessment is not published yet' }, { status: 403 });
    }
    if (assessment.course) {
      assertTenantScope(student, assessment.course.programme?.institutionId ?? null);
    }
    if (!assessment.formUrl) {
      return NextResponse.json({ error: 'Form URL is not configured' }, { status: 400 });
    }

    const secret = getGoogleFormsTokenSecret();
    if (!secret || !assessment.googleFormPrefillEntryId) {
      // Fall back to the bare formUrl if prefill entry or token secret is not yet configured
      return NextResponse.json({ url: assessment.formUrl, prefilled: false });
    }

    const token = signStudentFormToken(
      {
        userId: student.clerkId,
        assessmentId: assessment.id,
        email: student.email ?? undefined,
      },
      secret,
    );

    const url = buildPrefilledFormUrl(
      assessment.formUrl,
      assessment.googleFormPrefillEntryId,
      token,
    );
    return NextResponse.json({ url, prefilled: true });
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/google-form-url GET] Error:', error);
    return NextResponse.json({ error: 'Failed to build form URL' }, { status: 500 });
  }
}
