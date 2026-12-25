// app/api/past-papers/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { getScopeContext, isResourceInFullScope } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

// GET — fetch one past paper
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const scope = await getScopeContext();
    const paper = await prisma.pastPaper.findUnique({
      where: { id },
      include: {
        creator: { select: { name: true, email: true } },
        course: { select: { year: true, period: true, programme: { select: { institutionId: true } } } },
      },
    });

    if (!paper) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    // IDOR protection: check university, year, AND period match the user's scope
    if (!isResourceInFullScope(scope, paper.course)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json(paper);
  } catch (error) {
    console.error('[past-paper GET] Error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

// PUT — update a past paper (admin)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const {
      title,
      description,
      courseCode,
      year,
      semester,
      category,
      fileUrl,
      fileType,
      fileSize,
      thumbnailUrl,
    } = body;

    const paper = await prisma.pastPaper.update({
      where: { id },
      data: {
        title,
        description: description || null,
        courseCode: courseCode || null,
        year: year ? parseInt(String(year)) : null,
        semester: semester || null,
        category: category || 'final_exam',
        fileUrl,
        fileType: fileType || null,
        fileSize: fileSize ? parseInt(String(fileSize)) : null,
        ...(thumbnailUrl !== undefined
          ? {
              thumbnailUrl:
                typeof thumbnailUrl === 'string' && thumbnailUrl.trim()
                  ? thumbnailUrl.trim()
                  : null,
            }
          : {}),
      },
    });

    return NextResponse.json(paper);
  } catch (error: unknown) {
    console.error('[past-paper PUT] Error:', error);
    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to update' },
      { status: 500 }
    );
  }
}

// DELETE — delete a past paper (admin)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await prisma.pastPaper.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error('[past-paper DELETE] Error:', error);
    if ((error as { code?: string })?.code === 'P2025') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to delete' },
      { status: 500 }
    );
  }
}