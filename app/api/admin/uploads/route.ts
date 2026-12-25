// app/api/admin/uploads/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import cloudinary from '@/lib/cloudinary';
import { matchesFileMagicBytes } from '@/lib/security/file-signature';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];

// GET — list all pending uploads (admin only)
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10) || 50, 1), 100);
    const skip = Math.max(parseInt(searchParams.get('skip') || '0', 10) || 0, 0);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;

    const uploads = await prisma.pendingUpload.findMany({
      where,
      take: limit,
      skip,
      orderBy: { createdAt: 'desc' },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json(uploads);
  } catch (error) {
    console.error('[admin/uploads GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch uploads' },
      { status: 500 }
    );
  }
}

// POST — upload a file to staging area (admin only)
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // File size limit: 100 MB
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size exceeds 100 MB limit' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    // Detect resource type for Cloudinary
    const isPdf = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    const resourceType = isPdf || isImage ? 'image' : isVideo ? 'video' : 'raw';

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    if (!matchesFileMagicBytes(buffer, file.type)) {
      return NextResponse.json({ error: 'File contents do not match the declared file type' }, { status: 400 });
    }

    // Extract suggested course code from filename
    const codeMatch = file.name.match(/([A-Z]{2,4}\s*\d{3})/i);
    const suggestedCode = codeMatch ? codeMatch[1].trim() : null;

    const result = await new Promise<{ secure_url: string; public_id: string; duration?: number; bytes?: number; format?: string; resource_type?: string } | undefined>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'aplus/pending',
            resource_type: resourceType,
            use_filename: true,
            unique_filename: true,
          },
          (error, result) => {
            if (error) {
              console.error('[upload] Cloudinary error:', error);
              reject(error);
            } else {
              resolve(result);
            }
          }
        )
        .end(buffer);
    });

    if (!result || !result.secure_url) {
      return NextResponse.json(
        { error: 'Upload succeeded but no URL returned' },
        { status: 500 }
      );
    }

    // Get file extension
    const ext = file.name.split('.').pop() || '';

    const upload = await prisma.pendingUpload.create({
      data: {
        filename: result.public_id,
        originalName: file.name,
        url: result.secure_url,
        fileType: ext,
        mimeType: file.type,
        fileSize: file.size,
        suggestedCode,
        status: 'UNTAGGED',
        uploadedBy: auth.userId,
      },
    });

    return NextResponse.json(upload, { status: 201 });
  } catch (error: unknown) {
    console.error('[admin/uploads POST] Error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Upload failed' },
      { status: 500 }
    );
  }
}
