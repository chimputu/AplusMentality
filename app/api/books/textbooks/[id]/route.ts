// app/api/books/textbooks/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isSafeHttpUrl, type OpenTextbookSource } from '@/lib/open-textbooks';

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
const ALLOWED_SOURCES: OpenTextbookSource[] = ['openstax', 'open_textbook_library'];

// PATCH — edit textbook metadata or toggle isHidden (ADMIN / SUPER_ADMIN only)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(ADMIN_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await prisma.book.findFirst({
      where: { id, isCurated: true, source: { in: ALLOWED_SOURCES } },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Textbook not found' }, { status: 404 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const data: Record<string, unknown> = {};

    if (typeof body.title === 'string' && body.title.trim()) data.title = body.title.trim();
    if (typeof body.authors === 'string' && body.authors.trim()) data.authors = body.authors.trim();
    if (typeof body.subject === 'string' && body.subject.trim()) data.subjects = body.subject.trim();
    if (typeof body.license === 'string' && body.license.trim()) data.license = body.license.trim();
    if (typeof body.attribution === 'string') data.attribution = body.attribution.trim() || null;
    if (typeof body.description === 'string') data.description = body.description.trim() || null;
    if (typeof body.isHidden === 'boolean') data.isHidden = body.isHidden;
    if (typeof body.publishYear === 'number' && Number.isInteger(body.publishYear)) {
      data.publishYear = body.publishYear;
    } else if (body.publishYear === null) {
      data.publishYear = null;
    }

    if (typeof body.source === 'string') {
      if (!ALLOWED_SOURCES.includes(body.source as OpenTextbookSource)) {
        return NextResponse.json({ error: 'Invalid source.' }, { status: 400 });
      }
      data.source = body.source;
    }

    if (typeof body.readUrl === 'string') {
      const url = body.readUrl.trim();
      if (!isSafeHttpUrl(url)) {
        return NextResponse.json({ error: 'Official page link must be a valid https:// or http:// URL.' }, { status: 400 });
      }
      data.readUrl = url;
    }

    if (body.downloadPdfUrl !== undefined) {
      if (body.downloadPdfUrl === null || body.downloadPdfUrl === '') {
        data.downloadPdfUrl = null;
      } else if (typeof body.downloadPdfUrl === 'string' && isSafeHttpUrl(body.downloadPdfUrl)) {
        data.downloadPdfUrl = body.downloadPdfUrl.trim();
      } else {
        return NextResponse.json({ error: 'PDF download link must be a valid https:// or http:// URL.' }, { status: 400 });
      }
    }

    const updated = await prisma.book.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      id: updated.id,
      source: updated.source,
      sourceId: updated.sourceId,
      title: updated.title,
      authors: updated.authors,
      subject: updated.subjects ?? 'General',
      publishYear: updated.publishYear,
      description: updated.description ?? '',
      license: updated.license ?? '',
      attribution: updated.attribution ?? '',
      readUrl: updated.readUrl ?? '',
      downloadPdfUrl: updated.downloadPdfUrl,
      isHidden: updated.isHidden,
    });
  } catch (error) {
    console.error('[books/textbooks/[id] PATCH] Error:', error);
    return NextResponse.json({ error: 'Failed to update textbook' }, { status: 500 });
  }
}

// DELETE — remove a curated textbook (ADMIN / SUPER_ADMIN only)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(ADMIN_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await prisma.book.findFirst({
      where: { id, isCurated: true, source: { in: ALLOWED_SOURCES } },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Textbook not found' }, { status: 404 });
    }

    await prisma.book.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[books/textbooks/[id] DELETE] Error:', error);
    return NextResponse.json({ error: 'Failed to delete textbook' }, { status: 500 });
  }
}
