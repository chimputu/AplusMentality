import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getAuthUser } from '@/lib/auth';
import cloudinary from '@/lib/cloudinary';
import { createRateLimit } from '@/lib/rate-limit';
import { PRIVATE_TUTOR_DOCUMENTS, isPrivateTutorDocumentType } from '@/lib/tutor-documents';
import { matchesFileMagicBytes } from '@/lib/security/file-signature';

// SECURITY: Server-side upload limits for tutor documents
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB (matches MAX_DOCUMENT_SIZE in validation schema)
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
// Rate limiter: 12 tutor document uploads per minute per user (an application has up to 6 documents + retries)
const tutorDocLimiter = createRateLimit({ maxRequests: 12, windowMs: 60000 });

export async function POST(req: NextRequest) {
  try {
    const authResult = await getAuthUser();
    if (!authResult) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // SECURITY: Rate limiting
    const rateLimitResult = await tutorDocLimiter(authResult.user.clerkId);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many uploads. Please try again later.' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const documentType = formData.get('documentType');

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (typeof documentType !== 'string' || !isPrivateTutorDocumentType(documentType)) {
      return NextResponse.json({ error: 'Invalid document type' }, { status: 400 });
    }

    // SECURITY: Validate file size (server-side)
    if (file.size === 0) {
      return NextResponse.json({ error: 'Empty file' }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB` },
        { status: 400 }
      );
    }

    // SECURITY: Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    // SECURITY: Validate file extension
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ error: 'Unsupported file extension' }, { status: 400 });
    }

    if (documentType === 'profile-photo' && !file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Profile photo must be an image' }, { status: 400 });
    }
    if ((documentType === 'nrc-front' || documentType === 'nrc-back') && !file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'NRC documents must be images' }, { status: 400 });
    }

    const folder = PRIVATE_TUTOR_DOCUMENTS[documentType];
    const normalizedFormat = ext === '.jpeg' ? 'jpg' : ext.slice(1);

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // SECURITY (M6): Verify file magic bytes match declared MIME type
    if (!matchesFileMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'File contents do not match the declared file type' },
        { status: 400 }
      );
    }

    const result = await new Promise<{ secure_url: string; public_id: string; format: string }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            public_id: `tutor-applications/${authResult.user.id}/${folder}/${randomUUID()}-${normalizedFormat}`,
            resource_type: 'image',
            type: 'authenticated',
            use_filename: false,
            unique_filename: false,
          },
          (error, result) => {
            if (error) {
              console.error('[tutor-upload] Cloudinary error:', error);
              reject(error);
            } else if (result) {
              resolve(result);
            } else {
              reject(new Error('Cloudinary returned no result'));
            }
          }
        )
        .end(buffer);
    });

    if (!result || !result.public_id) {
      return NextResponse.json(
        { error: 'Upload succeeded but no asset identifier returned' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      publicId: result.public_id,
      format: result.format || normalizedFormat,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    console.error('[tutor-upload] Error:', message);
    return NextResponse.json(
      { error: 'Upload failed' },
      { status: 500 }
    );
  }
}
