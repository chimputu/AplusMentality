import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  scheduleFlashcardReview,
  type ReviewQuality,
} from '@/lib/study/spaced-repetition';

const reviewSchema = z.object({
  quality: z.number().int().min(0).max(5),
});

// POST /api/flashcards/[id]/review — records an SM-2 review and updates card schedule
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Quality must be an integer from 0 to 5' }, { status: 400 });
    }

    const existing = await prisma.flashcard.findFirst({
      where: { id, userId: auth.userId },
      select: {
        id: true,
        topic: true,
        front: true,
        back: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        nextReviewAt: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Flashcard not found' }, { status: 404 });
    }

    const now = new Date();
    const updatedSchedule = scheduleFlashcardReview(
      {
        id: existing.id,
        topic: existing.topic,
        front: existing.front,
        back: existing.back,
        easeFactor: existing.easeFactor,
        intervalDays: existing.intervalDays,
        repetitions: existing.repetitions,
        nextReviewAt: existing.nextReviewAt.toISOString(),
      },
      parsed.data.quality as ReviewQuality,
      now,
    );

    const [updatedCard] = await prisma.$transaction([
      prisma.flashcard.update({
        where: { id: existing.id },
        data: {
          easeFactor: updatedSchedule.easeFactor,
          intervalDays: updatedSchedule.intervalDays,
          repetitions: updatedSchedule.repetitions,
          nextReviewAt: new Date(updatedSchedule.nextReviewAt),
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
        },
      }),
      prisma.flashcardReview.create({
        data: {
          flashcardId: existing.id,
          userId: auth.userId,
          quality: parsed.data.quality,
          previousInterval: existing.intervalDays,
          newInterval: updatedSchedule.intervalDays,
          reviewedAt: now,
        },
      }),
    ]);

    return NextResponse.json({
      card: {
        ...updatedCard,
        nextReviewAt: updatedCard.nextReviewAt.toISOString(),
      },
    });
  } catch (err) {
    console.error('POST /api/flashcards/[id]/review error:', err);
    return NextResponse.json({ error: 'Failed to save review' }, { status: 500 });
  }
}
