import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const createFlashcardSchema = z.object({
  topic: z.string().trim().min(1, 'Topic is required').max(160),
  front: z.string().trim().min(1, 'Front prompt is required').max(1000),
  back: z.string().trim().min(1, 'Back answer is required').max(2000),
});

// GET /api/flashcards — lists only the authenticated student's flashcards
export async function GET() {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const cards = await prisma.flashcard.findMany({
      where: { userId: auth.userId },
      orderBy: [{ nextReviewAt: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        topic: true,
        front: true,
        back: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        nextReviewAt: true,
        createdAt: true,
      },
    });

    const now = Date.now();
    const dueCount = cards.filter((c) => new Date(c.nextReviewAt).getTime() <= now).length;

    return NextResponse.json({
      cards: cards.map((c) => ({
        ...c,
        nextReviewAt: c.nextReviewAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
      })),
      dueCount,
    });
  } catch (err) {
    console.error('GET /api/flashcards error:', err);
    return NextResponse.json({ error: 'Failed to load flashcards' }, { status: 500 });
  }
}

// POST /api/flashcards — creates a flashcard owned by the authenticated student
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createFlashcardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid flashcard data' },
        { status: 400 },
      );
    }

    const card = await prisma.flashcard.create({
      data: {
        userId: auth.userId,
        topic: parsed.data.topic,
        front: parsed.data.front,
        back: parsed.data.back,
      },
      select: {
        id: true,
        topic: true,
        front: true,
        back: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        nextReviewAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        card: {
          ...card,
          nextReviewAt: card.nextReviewAt.toISOString(),
          createdAt: card.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (err) {
    console.error('POST /api/flashcards error:', err);
    return NextResponse.json({ error: 'Failed to create flashcard' }, { status: 500 });
  }
}
