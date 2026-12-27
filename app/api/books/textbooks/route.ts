// app/api/books/textbooks/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  CURATED_OPEN_TEXTBOOKS,
  isSafeHttpUrl,
  type OpenTextbookSource,
} from '@/lib/open-textbooks';

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
const ALLOWED_SOURCES: OpenTextbookSource[] = ['openstax', 'open_textbook_library'];

// GET — list curated free university textbooks (OpenStax & Open Textbook Library).
// Publicly readable so students can browse; ?includeHidden=1 is respected only for admins.
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') ?? '').trim().toLowerCase();
    const subject = (searchParams.get('subject') ?? '').trim();
    const wantsHidden = searchParams.get('includeHidden') === '1';

    let includeHidden = false;
    if (wantsHidden) {
      const auth = await getAuthUser(ADMIN_ROLES);
      includeHidden = Boolean(auth);
    }

    const dbBooks = await prisma.book.findMany({
      where: {
        isCurated: true,
        source: { in: ALLOWED_SOURCES },
        ...(includeHidden ? {} : { isHidden: false }),
      },
      orderBy: [{ subjects: 'asc' }, { title: 'asc' }],
    });

    // If the database hasn't been seeded yet, fall back to the verified curated list
    // so the Textbooks tab works immediately after deploy.
    const sourceRows =
      dbBooks.length > 0 || includeHidden
        ? dbBooks.map((b) => ({
            id: b.id,
            source: b.source as OpenTextbookSource,
            sourceId: b.sourceId,
            title: b.title,
            authors: b.authors,
            subject: b.subjects ?? 'General',
            publishYear: b.publishYear,
            description: b.description ?? '',
            license: b.license ?? '',
            attribution: b.attribution ?? '',
            readUrl: b.readUrl ?? '',
            downloadPdfUrl: b.downloadPdfUrl,
            isHidden: b.isHidden,
          }))
        : CURATED_OPEN_TEXTBOOKS.map((b) => ({
            id: `${b.source}_${b.sourceId}`,
            ...b,
            isHidden: false,
          }));

    const filtered = sourceRows.filter((b) => {
      if (subject && subject !== 'All' && b.subject.toLowerCase() !== subject.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.authors.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.license.toLowerCase().includes(q)
      );
    });

    const subjects = Array.from(
      new Set(sourceRows.map((b) => b.subject).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));

    return NextResponse.json({
      textbooks: filtered,
      subjects,
      seeded: dbBooks.length > 0,
      count: filtered.length,
    });
  } catch (error) {
    console.error('[books/textbooks GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load textbooks' }, { status: 500 });
  }
}

// POST — add a curated open textbook (ADMIN / SUPER_ADMIN only)
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(ADMIN_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const authors = typeof body.authors === 'string' ? body.authors.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const source = typeof body.source === 'string' ? body.source.trim() : '';
    const license = typeof body.license === 'string' ? body.license.trim() : '';
    const attribution = typeof body.attribution === 'string' ? body.attribution.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const readUrl = typeof body.readUrl === 'string' ? body.readUrl.trim() : '';
    const downloadPdfUrl =
      typeof body.downloadPdfUrl === 'string' && body.downloadPdfUrl.trim()
        ? body.downloadPdfUrl.trim()
        : null;
    const publishYear =
      typeof body.publishYear === 'number' && Number.isInteger(body.publishYear)
        ? body.publishYear
        : null;

    if (!title || !authors || !subject || !license || !readUrl) {
      return NextResponse.json(
        { error: 'title, authors, subject, license, and official page link (readUrl) are required.' },
        { status: 400 },
      );
    }
    if (!ALLOWED_SOURCES.includes(source as OpenTextbookSource)) {
      return NextResponse.json(
        { error: 'source must be "openstax" or "open_textbook_library".' },
        { status: 400 },
      );
    }
    if (!isSafeHttpUrl(readUrl)) {
      return NextResponse.json(
        { error: 'Official page link must be a valid https:// or http:// URL.' },
        { status: 400 },
      );
    }
    if (downloadPdfUrl && !isSafeHttpUrl(downloadPdfUrl)) {
      return NextResponse.json(
        { error: 'PDF download link must be a valid https:// or http:// URL.' },
        { status: 400 },
      );
    }

    const rawSourceId =
      typeof body.sourceId === 'string' && body.sourceId.trim()
        ? body.sourceId.trim()
        : `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}-${randomUUID().slice(0, 6)}`;

    const created = await prisma.book.create({
      data: {
        source,
        sourceId: rawSourceId,
        title,
        authors,
        subjects: subject,
        publishYear,
        description: description || null,
        language: 'en',
        license,
        attribution: attribution || `${authors} — ${title}`,
        readUrl,
        downloadPdfUrl,
        isCurated: true,
        isHidden: Boolean(body.isHidden),
      },
    });

    return NextResponse.json({
      id: created.id,
      source: created.source,
      sourceId: created.sourceId,
      title: created.title,
      authors: created.authors,
      subject: created.subjects ?? 'General',
      publishYear: created.publishYear,
      description: created.description ?? '',
      license: created.license ?? '',
      attribution: created.attribution ?? '',
      readUrl: created.readUrl ?? '',
      downloadPdfUrl: created.downloadPdfUrl,
      isHidden: created.isHidden,
    }, { status: 201 });
  } catch (error) {
    console.error('[books/textbooks POST] Error:', error);
    return NextResponse.json({ error: 'Failed to add textbook' }, { status: 500 });
  }
}
