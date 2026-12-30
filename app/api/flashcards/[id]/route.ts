import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// DELETE /api/flashcards/[id] — deletes only if owned by the authenticated student
export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.flashcard.findFirst({
      where: { id, userId: auth.userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Flashcard not found' }, { status: 404 });
    }

    await prisma.flashcard.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/flashcards/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete flashcard' }, { status: 500 });
  }
}
