import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createRateLimit } from '@/lib/rate-limit';
import { uploadPartSchema } from '@/lib/materials/schemas';
import { createPrivatePartUrl, expectedUploadPartCount, expectedUploadPartSize } from '@/lib/materials/storage';
import { isMaterialScannerConfigured } from '@/lib/materials/scanner';

const partLimiter = createRateLimit({ maxRequests: 120, windowMs: 60_000, prefix: 'material-part' });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isMaterialScannerConfigured()) {
    return NextResponse.json({ error: 'Secure file scanning is not configured.' }, { status: 503 });
  }

  try {
    const rateLimit = await partLimiter(auth.user.clerkId);
    if (!rateLimit.allowed) return NextResponse.json({ error: 'Too many upload requests.' }, { status: 429 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    const parsed = uploadPartSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid part number.' }, { status: 400 });

    const { id } = await params;
    const file = await prisma.materialFile.findUnique({
      where: { id },
      select: {
        objectKey: true,
        multipartUploadId: true,
        sizeBytes: true,
        uploadState: true,
        fileState: true,
        expiresAt: true,
        createdById: true,
        material: { select: { uploaderId: true } },
      },
    });

    if (!file || file.createdById !== auth.user.clerkId || file.material.uploaderId !== auth.user.clerkId) {
      return NextResponse.json({ error: 'Upload not found.' }, { status: 404 });
    }
    if (file.uploadState !== 'INITIATED' || file.fileState !== 'QUARANTINED' || !file.multipartUploadId) {
      return NextResponse.json({ error: 'Upload is no longer active.' }, { status: 409 });
    }
    if (!file.expiresAt || file.expiresAt <= new Date()) {
      return NextResponse.json({ error: 'Upload intent has expired.' }, { status: 410 });
    }

    const sizeBytes = Number(file.sizeBytes);
    const { partNumber } = parsed.data;
    if (partNumber > expectedUploadPartCount(sizeBytes)) {
      return NextResponse.json({ error: 'Part number exceeds the expected upload length.' }, { status: 400 });
    }

    const url = await createPrivatePartUrl(
      file.objectKey,
      file.multipartUploadId,
      partNumber,
      expectedUploadPartSize(sizeBytes, partNumber),
    );
    return NextResponse.json({ url, partNumber, expiresInSeconds: 900 });
  } catch {
    return NextResponse.json({ error: 'Upload part could not be authorized.' }, { status: 503 });
  }
}