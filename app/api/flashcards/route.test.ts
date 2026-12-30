import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  flashcardFindMany: vi.fn(),
  flashcardCreate: vi.fn(),
  flashcardFindFirst: vi.fn(),
  flashcardUpdate: vi.fn(),
  flashcardDelete: vi.fn(),
  flashcardReviewCreate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    flashcard: {
      findMany: mocks.flashcardFindMany,
      create: mocks.flashcardCreate,
      findFirst: mocks.flashcardFindFirst,
      update: mocks.flashcardUpdate,
      delete: mocks.flashcardDelete,
    },
    flashcardReview: {
      create: mocks.flashcardReviewCreate,
    },
    $transaction: mocks.transaction,
  },
}));

import { GET, POST } from './route';
import { POST as REVIEW_POST } from './[id]/review/route';
import { DELETE } from './[id]/route';

describe('Flashcards API (auth & ownership isolation)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated GET /api/flashcards with 401', async () => {
    mocks.getAuthUser.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(mocks.flashcardFindMany).not.toHaveBeenCalled();
  });

  it('lists only the authenticated student flashcards', async () => {
    mocks.getAuthUser.mockResolvedValue({ userId: 'student-1', role: 'STUDENT' });
    mocks.flashcardFindMany.mockResolvedValue([
      {
        id: 'fc1',
        topic: 'Thermodynamics',
        front: 'First law?',
        back: 'Energy is conserved.',
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: new Date(Date.now() - 1000),
        createdAt: new Date(),
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.dueCount).toBe(1);
    expect(mocks.flashcardFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'student-1' } }),
    );
  });

  it('validates POST /api/flashcards body and creates card for owner', async () => {
    mocks.getAuthUser.mockResolvedValue({ userId: 'student-1', role: 'STUDENT' });
    const badRes = await POST(
      new NextRequest('http://localhost/api/flashcards', {
        method: 'POST',
        body: JSON.stringify({ topic: '', front: 'Q', back: 'A' }),
      }),
    );
    expect(badRes.status).toBe(400);

    mocks.flashcardCreate.mockResolvedValue({
      id: 'fc2',
      topic: 'SQL',
      front: 'What is INNER JOIN?',
      back: 'Matching rows from both tables.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: new Date(),
      createdAt: new Date(),
    });

    const okRes = await POST(
      new NextRequest('http://localhost/api/flashcards', {
        method: 'POST',
        body: JSON.stringify({
          topic: 'SQL',
          front: 'What is INNER JOIN?',
          back: 'Matching rows from both tables.',
        }),
      }),
    );
    expect(okRes.status).toBe(201);
    expect(mocks.flashcardCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 'student-1', topic: 'SQL' }),
      }),
    );
  });

  it('returns 404 when reviewing or deleting another student card', async () => {
    mocks.getAuthUser.mockResolvedValue({ userId: 'student-2', role: 'STUDENT' });
    mocks.flashcardFindFirst.mockResolvedValue(null);

    const reviewRes = await REVIEW_POST(
      new NextRequest('http://localhost/api/flashcards/fc1/review', {
        method: 'POST',
        body: JSON.stringify({ quality: 4 }),
      }),
      { params: Promise.resolve({ id: 'fc1' }) },
    );
    expect(reviewRes.status).toBe(404);
    expect(mocks.flashcardFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'fc1', userId: 'student-2' } }),
    );

    const delRes = await DELETE(
      new NextRequest('http://localhost/api/flashcards/fc1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'fc1' }) },
    );
    expect(delRes.status).toBe(404);
  });

  it('updates SM-2 schedule and logs FlashcardReview in a transaction', async () => {
    mocks.getAuthUser.mockResolvedValue({ userId: 'student-1', role: 'STUDENT' });
    mocks.flashcardFindFirst.mockResolvedValue({
      id: 'fc1',
      topic: 'Physics',
      front: 'F = ?',
      back: 'ma',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: new Date(),
    });
    const nextDate = new Date(Date.now() + 86400000);
    mocks.transaction.mockResolvedValue([
      {
        id: 'fc1',
        topic: 'Physics',
        front: 'F = ?',
        back: 'ma',
        easeFactor: 2.6,
        intervalDays: 1,
        repetitions: 1,
        nextReviewAt: nextDate,
      },
      { id: 'rev1' },
    ]);

    const res = await REVIEW_POST(
      new NextRequest('http://localhost/api/flashcards/fc1/review', {
        method: 'POST',
        body: JSON.stringify({ quality: 5 }),
      }),
      { params: Promise.resolve({ id: 'fc1' }) },
    );
    expect(res.status).toBe(200);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    const json = await res.json();
    expect(json.card.intervalDays).toBe(1);
    expect(json.card.repetitions).toBe(1);
  });
});
