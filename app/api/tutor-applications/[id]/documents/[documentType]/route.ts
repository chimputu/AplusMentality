import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  isPrivateTutorDocumentType,
  resolveTutorApplicationDocumentUrl,
} from '@/lib/tutor-documents';

const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

const ALLOWED_DOCUMENT_HOSTS = new Set([
  'api.cloudinary.com',
  'res.cloudinary.com',
]);

function isAllowedUpstreamDocumentUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (ALLOWED_DOCUMENT_HOSTS.has(parsed.hostname)) return true;
    return parsed.hostname.endsWith('.r2.cloudflarestorage.com');
  } catch {
    return false;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; documentType: string }> },
) {
  const authResult = await getAuthUser();
  if (!authResult) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { id, documentType } = await params;
  if (!isPrivateTutorDocumentType(documentType)) {
    return NextResponse.json(
      { error: 'Invalid document type.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const application = await prisma.tutorApplication.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        institutionId: true,
        cvUrl: true,
        cvPublicId: true,
        profilePhotoUrl: true,
        profilePhotoPublicId: true,
        nrcFrontUrl: true,
        nrcFrontPublicId: true,
        nrcBackUrl: true,
        nrcBackPublicId: true,
        grade12ResultsUrl: true,
        grade12ResultsPublicId: true,
        academicRecordsUrl: true,
        academicRecordsPublicId: true,
      },
    });

    if (!application) {
      return NextResponse.json(
        { error: 'Document not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const { user } = authResult;
    const isApplicantOwner = user.id === application.userId;
    const isSuperAdmin = user.role === 'SUPER_ADMIN';
    const isScopedInstitutionAdmin =
      user.role === 'ADMIN' &&
      Boolean(user.institutionId) &&
      application.institutionId === user.institutionId;

    if (!isApplicantOwner && !isSuperAdmin && !isScopedInstitutionAdmin) {
      return NextResponse.json(
        { error: 'Document not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const signedUrl = resolveTutorApplicationDocumentUrl(application, documentType);
    if (!signedUrl) {
      return NextResponse.json(
        { error: 'Document not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const inline = request.nextUrl.searchParams.get('inline') === '1';
    if (inline && isAllowedUpstreamDocumentUrl(signedUrl)) {
      const upstream = await fetch(signedUrl);
      if (!upstream.ok || !upstream.body) {
        return NextResponse.json(
          { error: 'Document is temporarily unavailable.' },
          { status: 502, headers: NO_STORE_HEADERS },
        );
      }

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      return new NextResponse(upstream.body, {
        status: 200,
        headers: {
          ...NO_STORE_HEADERS,
          'Content-Type': contentType,
          'Content-Disposition': 'inline',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'SAMEORIGIN',
        },
      });
    }

    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { error: 'Document is temporarily unavailable.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
