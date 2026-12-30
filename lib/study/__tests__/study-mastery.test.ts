import { describe, expect, it } from 'vitest';
import {
  createFlashcardSchedule,
  getDueCards,
  scheduleFlashcardReview,
} from '@/lib/study/spaced-repetition';
import { computeTopicMastery } from '@/lib/study/topic-mastery';

describe('SM-2 spaced-repetition scheduler', () => {
  it('expands intervals on repeated correct recalls (1 -> 6 -> scaled)', () => {
    const start = new Date('2026-12-01T08:00:00.000Z');
    const card0 = createFlashcardSchedule(
      { id: 'c1', topic: 'Thermodynamics', front: 'First law?', back: 'Energy is conserved.' },
      start,
    );

    const r1 = scheduleFlashcardReview(card0, 5, start);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);

    const r2 = scheduleFlashcardReview(r1, 4, start);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = scheduleFlashcardReview(r2, 5, start);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBeGreaterThan(6);
  });

  it('resets repetitions and schedules tomorrow when forgotten', () => {
    const start = new Date('2026-12-01T08:00:00.000Z');
    const card = {
      ...createFlashcardSchedule(
        { id: 'c2', topic: 'Optics', front: 'Snell law?', back: 'n1 sin θ1 = n2 sin θ2' },
        start,
      ),
      repetitions: 3,
      intervalDays: 14,
      easeFactor: 2.5,
    };

    const next = scheduleFlashcardReview(card, 1, start);
    expect(next.repetitions).toBe(0);
    expect(next.intervalDays).toBe(1);
    expect(next.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('returns only due cards ordered oldest first', () => {
    const now = new Date('2026-12-10T00:00:00.000Z');
    const dueCard = createFlashcardSchedule(
      { id: 'due', topic: 'Forces', front: 'F = ?', back: 'ma' },
      new Date('2026-12-08T00:00:00.000Z'),
    );
    const futureCard = createFlashcardSchedule(
      { id: 'future', topic: 'Waves', front: 'v = ?', back: 'fλ' },
      new Date('2026-12-12T00:00:00.000Z'),
    );

    const due = getDueCards([futureCard, dueCard], now);
    expect(due.map((c) => c.id)).toEqual(['due']);
  });
});

describe('computeTopicMastery', () => {
  it('flags weak topics and recommends matching videos with actionable wording', () => {
    const outcomes = [
      { questionId: 'q1', topic: 'Thermodynamics', isCorrect: false },
      { questionId: 'q2', topic: 'Thermodynamics', isCorrect: false },
      { questionId: 'q3', topic: 'Thermodynamics', isCorrect: false },
      { questionId: 'q4', topic: 'Kinematics', isCorrect: true },
      { questionId: 'q5', topic: 'Kinematics', isCorrect: true },
    ];
    const videos = [
      { id: 'v1', title: 'Thermodynamics: Laws & Heat Engines', href: '/courses/phy/v1' },
      { id: 'v2', title: 'Worked Thermodynamics Exam Problems', href: '/courses/phy/v2' },
      { id: 'v3', title: 'Intro to Kinematics', href: '/courses/phy/v3' },
    ];

    const summary = computeTopicMastery(outcomes, videos);
    expect(summary[0].topic).toBe('Thermodynamics');
    expect(summary[0].missedCount).toBe(3);
    expect(summary[0].status).toBe('needs-revision');
    expect(summary[0].recommendedVideos).toHaveLength(2);
    expect(summary[0].guidanceMessage).toBe(
      'You missed 3 questions on Thermodynamics — review these 2 videos.',
    );

    expect(summary[1].topic).toBe('Kinematics');
    expect(summary[1].status).toBe('mastered');
    expect(summary[1].recommendedVideos).toHaveLength(0);
  });
});
