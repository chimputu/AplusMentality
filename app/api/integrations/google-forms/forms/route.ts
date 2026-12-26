// app/api/integrations/google-forms/forms/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getGoogleFormsWebhookSecret,
  isRequestTimestampFresh,
  verifyWebhookSignature,
} from '@/lib/integrations/google-forms';

// POST — return form IDs of active GOOGLE_FORM assessments for Apps Script sync
export async function POST(req: NextRequest) {
  const secret = getGoogleFormsWebhookSecret();
  if (!secret) {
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
    body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isRequestTimestampFresh(body.sentAt)) {
    return NextResponse.json(
      { error: 'Request timestamp is missing or stale (older than 5 minutes)' },
      { status: 401 },
    );
  }

  try {
    const assessments = await prisma.assessment.findMany({
      where: {
        mode: 'GOOGLE_FORM',
        isPublished: true,
        googleFormId: { not: null },
      },
      select: {
        id: true,
        title: true,
        googleFormId: true,
        googleFormPrefillEntryId: true,
        googleFormLastSyncedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      forms: assessments
        .filter((a): a is typeof a & { googleFormId: string } => Boolean(a.googleFormId))
        .map((a) => ({
          assessmentId: a.id,
          title: a.title,
          formId: a.googleFormId,
          prefillEntryId: a.googleFormPrefillEntryId,
          lastSyncedAt: a.googleFormLastSyncedAt?.toISOString() ?? null,
        })),
    });
  } catch (error) {
    console.error('[integrations/google-forms/forms POST] Error:', error);
    return NextResponse.json({ error: 'Failed to load forms' }, { status: 500 });
  }
}
