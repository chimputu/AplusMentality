// app/api/upload/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import cloudinary from '@/lib/cloudinary';
import { prisma } from '@/lib/prisma';
import { createRateLimit } from '@/lib/rate-limit';
import { matchesFileMagicBytes } from '@/lib/security/file-signature';
import { evaluateMediaContentSafety } from '@/lib/security/content-safety';
import { getRedisClient } from '@/lib/cache';

// SECURITY: Server-side upload limits
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'application/vnd.ms-powerpoint', // .ppt
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/msword', // .doc
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
];
const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.pptx',
  '.ppt',
  '.docx',
  '.doc',
  '.xlsx',
  '.xls',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
];

// Server-selected folders — client cannot choose arbitrary folders.
// Role matrix: shared teaching material folders are staff-only; students may
// only submit their own answers/assessment files.
const FOLDER_ROLES: Record<string, string[]> = {
  assessments: ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  'quiz-answers': ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  'assignment-answers': ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  'lecture-slides': ['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  'past-papers': ['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  'blog-covers': ['ADMIN', 'SUPER_ADMIN'],
  banners: ['ADMIN', 'SUPER_ADMIN'],
  'chat-attachments': ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
};
const ALLOWED_FOLDERS = Object.keys(FOLDER_ROLES);
const DAILY_BYTE_QUOTA = 200 * 1024 * 1024; // 200 MB/day/user via Redis

// Rate limiter: 10 uploads per minute per user
const uploadLimiter = createRateLimit({ maxRequests: 10, windowMs: 60000 });

export async function POST(req: NextRequest) {
  try {
    // SECURITY: Authenticate via Clerk
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { clerkId } });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // SECURITY: Rate limiting
    const rateLimitResult = await uploadLimiter(clerkId);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many uploads. Please try again later.' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const folderParam = (formData.get('folder') as string) || 'assessments';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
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

    // SECURITY: Validate file extension
    const dotIndex = file.name.lastIndexOf('.');
    const ext = dotIndex >= 0 ? file.name.toLowerCase().slice(dotIndex) : '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ error: 'Unsupported file extension' }, { status: 400 });
    }

    // Normalize common browser MIME quirks (e.g. image/jpg or empty type on mobile)
    const rawType = (file.type || '').toLowerCase();
    const EXT_MIME_FALLBACK: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
    };
    const effectiveMimeType =
      rawType === 'image/jpg'
        ? 'image/jpeg'
        : rawType || EXT_MIME_FALLBACK[ext] || '';

    // SECURITY: Validate MIME type (do not trust client-only)
    if (!ALLOWED_MIME_TYPES.includes(effectiveMimeType)) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    // SECURITY: Server-selected folder + role matrix (unknown folders rejected, not remapped)
    if (!ALLOWED_FOLDERS.includes(folderParam)) {
      return NextResponse.json({ error: 'Unsupported upload folder' }, { status: 400 });
    }
    const folder = folderParam;
    if (!FOLDER_ROLES[folder].includes(user.role)) {
      return NextResponse.json({ error: 'Your role cannot upload to this folder' }, { status: 403 });
    }
    if ((folder === 'blog-covers' || folder === 'banners') && !effectiveMimeType.startsWith('image/')) {
      return NextResponse.json({ error: 'Cover and banner images must be images' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // SECURITY (M6): Verify actual file magic bytes match declared MIME type
    // BEFORE charging the user's daily upload byte quota.
    if (!matchesFileMagicBytes(buffer, effectiveMimeType)) {
      return NextResponse.json(
        { error: 'File contents do not match the declared file type' },
        { status: 400 }
      );
    }

    // Content safety check: block pornographic videos/images and non-educational
    // explicit sexual content; flag educational anatomy/health-sciences imagery
    // for human moderator review.
    const safety = evaluateMediaContentSafety({
      fileName: file.name,
      mimeType: effectiveMimeType,
      title: typeof formData.get('title') === 'string' ? (formData.get('title') as string) : undefined,
      description: typeof formData.get('description') === 'string' ? (formData.get('description') as string) : undefined,
      folder,
      educationalContextConfirmed: formData.get('educationalContext') === 'true',
    });

    if (safety.decision === 'BLOCK') {
      console.warn(
        JSON.stringify({
          event: 'media_upload_blocked_content_safety',
          userId: clerkId,
          folder,
          mimeType: effectiveMimeType,
          category: safety.matchedCategory,
          timestamp: new Date().toISOString(),
        }),
      );
      return NextResponse.json(
        {
          error: safety.reason ?? 'This upload violates A+ Mentality content safety policy.',
          code: 'CONTENT_POLICY_BLOCKED',
        },
        { status: 400 }
      );
    }

    // Daily byte quota (count limiter alone permits 10 x 50MB/min indefinitely)
    const redis = getRedisClient();
    if (redis) {
      const dayKey = `upload-bytes:${clerkId}:${new Date().toISOString().slice(0, 10)}`;
      const total = await redis.incrby(dayKey, file.size);
      if (total === file.size) await redis.expire(dayKey, 36 * 3600).catch(() => {});
      if (total > DAILY_BYTE_QUOTA) {
        await redis.incrby(dayKey, -file.size).catch(() => {});
        return NextResponse.json({ error: 'Daily upload quota exceeded' }, { status: 429 });
      }
    } else if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Upload quota service unavailable' }, { status: 503 });
    }

    // Detect resource type for Cloudinary
    const isPdf = effectiveMimeType === 'application/pdf';
    const isImage = effectiveMimeType.startsWith('image/');
    const isVideo = effectiveMimeType.startsWith('video/');
    const resourceType = isPdf || isImage ? 'image' : isVideo ? 'video' : 'raw';
    const moderationProvider = process.env.CLOUDINARY_MODERATION_PROVIDER?.trim();

    const result = await new Promise<{ secure_url: string; public_id: string; duration?: number; bytes?: number; format?: string; resource_type?: string } | undefined>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: `aplus/${folder}`,
            resource_type: resourceType,
            use_filename: true,
            unique_filename: true,
            ...(moderationProvider && (isImage || isVideo) ? { moderation: moderationProvider } : {}),
            ...(safety.decision === 'REVIEW_REQUIRED' ? { tags: ['needs-content-review'] } : {}),
          },
          (error, result) => {
            if (error) {
              console.error('[upload] Cloudinary error:', (error instanceof Error ? error.message : String(error)));
              reject(error);
            } else {
              resolve(result);
            }
          }
        )
        .end(buffer);
    });

    if (!result || !result.secure_url) {
      console.error('[upload] Cloudinary returned no secure_url');
      return NextResponse.json(
        { error: 'Upload failed' },
        { status: 500 }
      );
    }

    if (safety.decision === 'REVIEW_REQUIRED') {
      console.warn(
        JSON.stringify({
          event: 'media_upload_flagged_for_review',
          userId: clerkId,
          folder,
          publicId: result.public_id,
          category: safety.matchedCategory,
          timestamp: new Date().toISOString(),
        }),
      );
    }

    return NextResponse.json({
      url: result.secure_url,
      publicId: result.public_id,
      bytes: result.bytes,
      format: result.format,
      moderationStatus: safety.decision === 'REVIEW_REQUIRED' ? 'REVIEW_REQUIRED' : 'PASSED',
      ...(safety.decision === 'REVIEW_REQUIRED' ? { requiresReview: true, moderationNote: safety.reason } : {}),
    });
  } catch (error: unknown) {
    console.error('[upload] Error:', (error instanceof Error ? error.message : String(error)));
    return NextResponse.json(
      { error: 'Upload failed' },
      { status: 500 }
    );
  }
}